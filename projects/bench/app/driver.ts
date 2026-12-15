import type { ApplicationRef, ComponentRef, ViewContainerRef } from '@angular/core';

import type { BenchFixture } from './fixture';
import { type BenchTracked, hasShortTimeout, native, startCycle, takeLongTasks, tracked } from './track';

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

/** `window.ngwrBench`, the runner's whole view of the app. */
interface BenchDriver {
  fixtures(): BenchFixtureInfo[];
  mount(name: string): Promise<void>;
  step(name: string): Promise<void>;
  unmount(): Promise<void>;
  tracked(): BenchTracked;
  page(): BenchPageState;
  longTasks(): number[];
}

/** The longest a step is given to come to rest. */
const SETTLE_LIMIT = 3000;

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
 */
async function settle(app: ApplicationRef): Promise<void> {
  const deadline = performance.now() + SETTLE_LIMIT;
  await frame();
  await app.whenStable();
  await frame();
  while ((hasShortTimeout() || animating()) && performance.now() < deadline) {
    await new Promise(resolve => native.setTimeout(resolve, 16));
  }
  await app.whenStable();
  await frame();
  await frame();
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
      const ref = outlet.createComponent(fixture.component);
      ref.changeDetectorRef.detectChanges();
      mounted = { fixture, ref };
      await settle(app);
    },

    async step(name) {
      if (!mounted) throw new Error('bench: nothing is mounted');
      const run = mounted.fixture.steps[name];
      if (!run) throw new Error(`bench: "${mounted.fixture.name}" has no step "${name}"`);
      await task();
      await run(mounted.ref.instance, mounted.ref.location.nativeElement as HTMLElement);
      await settle(app);
    },

    async unmount() {
      if (!mounted) throw new Error('bench: nothing is mounted');
      await task();
      mounted.ref.destroy();
      mounted = null;
      await settle(app);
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
export type { BenchDriver, BenchElementState, BenchFixtureInfo, BenchPageState };
