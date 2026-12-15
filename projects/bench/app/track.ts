/**
 * What the page still holds: timers, observers and global listeners, each with
 * enough of a description to name a leak. Installed before Angular loads.
 *
 * Nothing here keeps a tracked object alive. An observer is held weakly and
 * dropped once collected, and a target is recorded as text.
 */

interface TimerEntry {
  readonly kind: 'timeout' | 'interval' | 'raf';
  readonly delay: number;
  readonly cycle: number;
}

interface ObserverEntry {
  readonly kind: string;
  readonly cycle: number;
  readonly ref: WeakRef<object>;
  readonly targets: Map<string, number>;
}

interface ListenerEntry {
  readonly on: string;
  readonly type: string;
  readonly cycle: number;
}

/** Live handles by kind, and the ones the current cycle added, one line per distinct source. */
interface BenchTracked {
  readonly timeouts: number;
  readonly intervals: number;
  readonly frames: number;
  readonly observers: number;
  readonly listeners: number;
  readonly added: readonly string[];
}

type AnyFn = (...args: never[]) => unknown;

/** The browser's own functions, for the bench's waits: they must not show up in what it counts. */
const native = {
  setTimeout: window.setTimeout.bind(window),
  requestAnimationFrame: window.requestAnimationFrame.bind(window),
};

/**
 * A pending timeout at most this long is something a step should wait out. It
 * covers the 1.5s after which the CDK's live announcer clears its region.
 */
const SHORT_TIMEOUT = 2000;

const timers = new Map<number, TimerEntry>();
const frames = new Map<number, TimerEntry>();

/** Frames the app asked for since `takeFrames()` last ran. */
let requestedFrames = 0;
const observers = new Map<number, ObserverEntry>();
const listeners = new Map<EventTarget, Map<string, Map<unknown, ListenerEntry>>>();
const longTasks: number[] = [];

let cycle = 0;
let nextObserver = 0;
let installed = false;

function describe(node: unknown): string {
  if (node === window) return 'window';
  if (node === document) return 'document';
  if (!(node instanceof Element)) return node instanceof Node ? node.nodeName.toLowerCase() : 'object';
  const classes = [...node.classList].slice(0, 2).map(name => `.${name}`);
  return `${node.tagName.toLowerCase()}${classes.join('')}`;
}

function patchTimers(): void {
  const setTimeout = window.setTimeout.bind(window);
  const setInterval = window.setInterval.bind(window);
  const clearTimeout = window.clearTimeout.bind(window);
  const clearInterval = window.clearInterval.bind(window);
  const requestAnimationFrame = window.requestAnimationFrame.bind(window);
  const cancelAnimationFrame = window.cancelAnimationFrame.bind(window);

  const timeout = (handler: TimerHandler, delay?: number, ...args: unknown[]): number => {
    if (typeof handler !== 'function') return setTimeout(handler, delay, ...args);
    const id = setTimeout(() => {
      timers.delete(id);
      (handler as AnyFn)(...(args as never[]));
    }, delay);
    timers.set(id, { kind: 'timeout', delay: delay ?? 0, cycle });
    return id;
  };
  const interval = (handler: TimerHandler, delay?: number, ...args: unknown[]): number => {
    const id = setInterval(handler, delay, ...args);
    timers.set(id, { kind: 'interval', delay: delay ?? 0, cycle });
    return id;
  };
  // The two share one id space, and either clear stops either timer.
  const clear =
    (original: (id?: number) => void) =>
    (id?: number): void => {
      if (id !== undefined) timers.delete(id);
      original(id);
    };

  window.setTimeout = timeout as typeof window.setTimeout;
  window.setInterval = interval as typeof window.setInterval;
  window.clearTimeout = clear(clearTimeout) as typeof window.clearTimeout;
  window.clearInterval = clear(clearInterval) as typeof window.clearInterval;

  window.requestAnimationFrame = (callback: FrameRequestCallback): number => {
    const id = requestAnimationFrame(time => {
      frames.delete(id);
      callback(time);
    });
    frames.set(id, { kind: 'raf', delay: 0, cycle });
    requestedFrames++;
    return id;
  };
  window.cancelAnimationFrame = (id: number): void => {
    frames.delete(id);
    cancelAnimationFrame(id);
  };
}

interface ObserverLike {
  observe(target: Node, ...rest: unknown[]): void;
  unobserve?(target: Node): void;
  disconnect(): void;
}

function patchObserver(name: 'ResizeObserver' | 'MutationObserver' | 'IntersectionObserver'): void {
  const scope = window as unknown as Record<string, new (...args: unknown[]) => ObserverLike>;
  const Native = scope[name];
  const collected = new FinalizationRegistry<number>(id => observers.delete(id));

  scope[name] = class extends Native {
    private readonly benchId = nextObserver++;

    constructor(...args: unknown[]) {
      super(...args);
      observers.set(this.benchId, { kind: name, cycle, ref: new WeakRef(this), targets: new Map() });
      collected.register(this, this.benchId);
    }

    override observe(target: Node, ...rest: unknown[]): void {
      const targets = observers.get(this.benchId)?.targets;
      const key = describe(target);
      targets?.set(key, (targets.get(key) ?? 0) + 1);
      super.observe(target, ...rest);
    }

    override unobserve(target: Node): void {
      const targets = observers.get(this.benchId)?.targets;
      const key = describe(target);
      const left = (targets?.get(key) ?? 0) - 1;
      if (left > 0) targets?.set(key, left);
      else targets?.delete(key);
      super.unobserve?.(target);
    }

    override disconnect(): void {
      observers.get(this.benchId)?.targets.clear();
      super.disconnect();
    }
  };
}

function patchListeners(): void {
  const tracked = (target: unknown): target is EventTarget =>
    target === window || target === document || target === document.body || target === document.documentElement;
  // eslint-disable-next-line @typescript-eslint/unbound-method -- always invoked through `.call(target, ...)`
  const { addEventListener, removeEventListener } = EventTarget.prototype;
  const captures = (options?: boolean | AddEventListenerOptions): boolean =>
    typeof options === 'boolean' ? options : (options?.capture ?? false);

  const forget = (target: EventTarget, key: string, listener: unknown): void => {
    listeners.get(target)?.get(key)?.delete(listener);
  };

  EventTarget.prototype.addEventListener = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | AddEventListenerOptions
  ): void {
    // `globalThis.addEventListener(...)` arrives with no receiver.
    const target = (this as EventTarget | undefined) ?? window;
    if (listener && tracked(target)) {
      const key = `${type}${captures(options) ? ' (capture)' : ''}`;
      let byKey = listeners.get(target);
      if (!byKey) listeners.set(target, (byKey = new Map<string, Map<unknown, ListenerEntry>>()));
      let entries = byKey.get(key);
      if (!entries) byKey.set(key, (entries = new Map<unknown, ListenerEntry>()));
      if (!entries.has(listener)) {
        entries.set(listener, { on: describe(target), type: key, cycle });
        if (typeof options === 'object') {
          // Registered after the real one, so it runs after it and sees it gone.
          if (options.once) {
            addEventListener.call(target, type, () => forget(target, key, listener), {
              once: true,
              capture: options.capture,
            });
          }
          options.signal?.addEventListener('abort', () => forget(target, key, listener), { once: true });
        }
      }
    }
    addEventListener.call(target, type, listener, options);
  };

  EventTarget.prototype.removeEventListener = function (
    this: EventTarget,
    type: string,
    listener: EventListenerOrEventListenerObject | null,
    options?: boolean | EventListenerOptions
  ): void {
    const target = (this as EventTarget | undefined) ?? window;
    if (listener && tracked(target)) forget(target, `${type}${captures(options) ? ' (capture)' : ''}`, listener);
    removeEventListener.call(target, type, listener, options);
  };
}

/** Patches the page. Call once, before any Angular module is evaluated. */
function installTracking(): void {
  if (installed) return;
  installed = true;

  // Before the patches, so the bench's own observer is not one of the tracked.
  new PerformanceObserver(list => {
    for (const entry of list.getEntries()) longTasks.push(Math.round(entry.duration));
  }).observe({ type: 'longtask' });

  patchTimers();
  patchObserver('ResizeObserver');
  patchObserver('MutationObserver');
  patchObserver('IntersectionObserver');
  patchListeners();
}

/** Starts a cycle: what is created from here on is what `tracked().added` lists. */
function startCycle(): void {
  cycle++;
}

/** Long tasks since the last call, in milliseconds. */
function takeLongTasks(): number[] {
  return longTasks.splice(0);
}

/** Whether a timeout a step should wait for is still pending. */
function hasShortTimeout(): boolean {
  for (const timer of timers.values()) {
    if (timer.kind === 'timeout' && timer.delay <= SHORT_TIMEOUT) return true;
  }
  return false;
}

function tracked(): BenchTracked {
  const added = new Map<string, number>();
  const add = (line: string): void => void added.set(line, (added.get(line) ?? 0) + 1);

  let timeouts = 0;
  let intervals = 0;
  for (const timer of timers.values()) {
    if (timer.kind === 'timeout') timeouts++;
    else intervals++;
    if (timer.cycle === cycle) add(`${timer.kind} ${timer.delay}ms`);
  }
  for (const frame of frames.values()) {
    if (frame.cycle === cycle) add('requestAnimationFrame');
  }

  let liveObservers = 0;
  for (const observer of observers.values()) {
    if (observer.targets.size === 0 || !observer.ref.deref()) continue;
    liveObservers++;
    if (observer.cycle === cycle) add(`${observer.kind} on ${[...observer.targets.keys()].join(', ')}`);
  }

  let liveListeners = 0;
  for (const byKey of listeners.values()) {
    for (const entries of byKey.values()) {
      for (const entry of entries.values()) {
        liveListeners++;
        if (entry.cycle === cycle) add(`listener ${entry.on} ${entry.type}`);
      }
    }
  }

  return {
    timeouts,
    intervals,
    frames: frames.size,
    observers: liveObservers,
    listeners: liveListeners,
    added: [...added].map(([line, count]) => (count > 1 ? `${line} x${count}` : line)).sort(),
  };
}

/** How many frames the app asked for since the last call. */
function takeFrames(): number {
  const count = requestedFrames;
  requestedFrames = 0;
  return count;
}

export { hasShortTimeout, installTracking, native, startCycle, takeFrames, takeLongTasks, tracked };
export type { BenchTracked };
