import type { ApplicationRef, ComponentRef, ViewContainerRef } from '@angular/core';

import type { BenchFixture } from './fixture';
import { type BenchTracked, hasShortTimeout, native, startCycle, takeFrames, takeLongTasks, tracked } from './track';

/** An element as the runner compares it: what it is and every attribute on it. */
interface BenchElementState {
  readonly element: string;
  readonly attributes: Readonly<Record<string, string>>;
}

/** What a component can leave on the page outside its own host. */
interface BenchPageState {
  readonly html: BenchElementState;
  readonly body: BenchElementState;
  /** The direct children of `<body>`. */
  readonly children: readonly BenchElementState[];
  readonly overlayPanes: number;
  /** Elements in the document. */
  readonly nodes: number;
}

/** The fixtures, as the runner lists them. */
interface BenchFixtureInfo {
  readonly name: string;
  readonly steps: readonly string[];
  readonly clocked: boolean;
}

/** How a call came to rest: whether it waited on an animation, and how many frames the app asked for. */
interface BenchRest {
  readonly animated: boolean;
  readonly frames: number;
}

/**
 * `window.ngwrBench`, the runner's whole view of the app. `mount`, `step` and
 * `unmount` resolve to how the call came to rest, so that how many frames it
 * saw, and its layout and style counts, follow the clock.
 */
interface BenchDriver {
  fixtures(): BenchFixtureInfo[];
  mount(name: string): Promise<BenchRest>;
  step(name: string): Promise<BenchRest>;
  unmount(): Promise<BenchRest>;
  tracked(): BenchTracked;
  page(): BenchPageState;
  longTasks(): number[];
}

/** The longest a step is given to come to rest. */
const SETTLE_LIMIT = 3000;

/** Frames a call may ask for and still count as one-off work rather than an animation. */
const ONE_OFF_FRAMES = 2;

function frame(): Promise<void> {
  return new Promise(resolve => native.requestAnimationFrame(() => resolve()));
}

/** Whether an animation that ends on its own is still running. */
function animating(): boolean {
  return document.getAnimations().some(animation => {
    if (animation.playState !== 'running') return false;
    const end = animation.effect?.getComputedTiming().endTime;
    return typeof end === 'number' && Number.isFinite(end);
  });
}

/**
 * Resolves when the page is at rest: Angular stable, no short timeout pending,
 * no finite animation running. A loop that never ends is not waited for.
 * Resolves to whether an animation ran: a CSS or Web animation, or the app
 * asking for frame after frame.
 */
async function settle(app: ApplicationRef): Promise<BenchRest> {
  const deadline = performance.now() + SETTLE_LIMIT;
  let animated = false;
  let drawn = 0;
  await frame();
  await app.whenStable();
  await frame();
  while (performance.now() < deadline) {
    const moving = animating();
    animated ||= moving;
    if (!moving && !hasShortTimeout()) break;
    if (moving) drawn++;
    await frame();
  }
  await app.whenStable();
  await frame();
  await frame();
  const requested = takeFrames();
  // A CSS animation asks the app for no frame, so the frames waited through count too.
  return { animated: animated || requested > ONE_OFF_FRAMES, frames: Math.max(requested, drawn) };
}

/**
 * A fresh task. The runner's call arrives through the debugger, and what runs
 * in that call the browser's script time does not count.
 */
function task(): Promise<void> {
  return new Promise(resolve => native.setTimeout(() => resolve()));
}

function elementState(element: Element): BenchElementState {
  const id = element.id ? `#${element.id}` : '';
  const classes = [...element.classList].map(name => `.${name}`).join('');
  return {
    element: `${element.tagName.toLowerCase()}${id}${classes}`,
    attributes: Object.fromEntries([...element.attributes].map(attribute => [attribute.name, attribute.value])),
  };
}

function createDriver(app: ApplicationRef, outlet: ViewContainerRef, registry: readonly BenchFixture[]): BenchDriver {
  let mounted: { readonly fixture: BenchFixture; readonly ref: ComponentRef<unknown> } | null = null;

  return {
    fixtures: () =>
      registry.map(({ name, steps, clocked }) => ({ name, steps: Object.keys(steps), clocked: clocked ?? false })),

    async mount(name) {
      if (mounted) throw new Error(`bench: "${mounted.fixture.name}" is still mounted`);
      const fixture = registry.find(candidate => candidate.name === name);
      if (!fixture) throw new Error(`bench: no fixture "${name}"`);
      await task();
      startCycle();
      takeFrames();
      const ref = outlet.createComponent(fixture.component);
      ref.changeDetectorRef.detectChanges();
      mounted = { fixture, ref };
      return settle(app);
    },

    async step(name) {
      if (!mounted) throw new Error('bench: nothing is mounted');
      const run = mounted.fixture.steps[name];
      if (!run) throw new Error(`bench: "${mounted.fixture.name}" has no step "${name}"`);
      await task();
      takeFrames();
      await run(mounted.ref.instance, mounted.ref.location.nativeElement as HTMLElement);
      return settle(app);
    },

    async unmount() {
      if (!mounted) throw new Error('bench: nothing is mounted');
      await task();
      takeFrames();
      mounted.ref.destroy();
      mounted = null;
      return settle(app);
    },

    tracked,

    page: () => ({
      html: elementState(document.documentElement),
      body: elementState(document.body),
      children: [...document.body.children].map(elementState),
      overlayPanes: document.querySelectorAll('.cdk-overlay-pane').length,
      nodes: document.getElementsByTagName('*').length,
    }),

    longTasks: takeLongTasks,
  };
}

export { createDriver };
export type { BenchDriver, BenchElementState, BenchRest, BenchFixtureInfo, BenchPageState };
