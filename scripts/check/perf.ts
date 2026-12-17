/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * Leaks and cost of the library itself, measured on `projects/bench`: one ngwr
 * component at a time, mounted, driven through its steps and destroyed, over
 * and over, in a real Chromium.
 *
 * A leak fails the run. It is one of two things:
 *
 *   - a count that grows on every cycle: DOM nodes, listeners and documents as
 *     the browser counts them after a forced GC, and the timers, observers and
 *     global listeners the bench app tracks. One step up after the warm-up is a
 *     cache and passes; one node per cycle does not.
 *   - something left on the page after the fixture is destroyed: an overlay
 *     pane, a child of `<body>`, an attribute on `<html>`, `<body>` or a child
 *     of it, or a timer, observer or global listener created during the cycle.
 *
 * The heap is printed, and fails only on steady growth far above its noise.
 *
 * Cost is the script, layout and style time of each step, which is printed and
 * never compared (a runner is too noisy for that), and three counts that are:
 * layouts, style recalculations and elements, against
 * `scripts/baselines/perf.json`. A step that waited on an animation sees as
 * many frames as the machine draws, so its counts are printed, not compared.
 *
 *   pnpm check:perf                   # build the bench, verify against the baseline
 *   pnpm check:perf --update          # re-record the baseline
 *   pnpm check:perf --only='^charts/' # the fixtures a regex matches
 *   pnpm check:perf --dist            # reuse dist/bench instead of building it
 *   pnpm check:perf --channel=chrome  # the installed Chrome, not Playwright's Chromium
 */

import { existsSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { env, exit } from 'node:process';

import type { Browser, CDPSession, Page } from 'playwright';

import type { BenchDriver, BenchElementState, BenchFixtureInfo, BenchPageState } from '../../projects/bench/app/driver';
import type { BenchTracked } from '../../projects/bench/app/track';
import { parseFlags } from '../lib/args';
import { readBaselineStrict, writeBaseline } from '../lib/baselines';
import { withDistBrowser } from '../lib/dist-site';
import { err } from '../lib/log/err';
import { info } from '../lib/log/info';
import { ROOT_PATH } from '../lib/paths/root';
import { step } from '../lib/run/step';

const DIST = resolve(ROOT_PATH, 'dist/bench');

/** Cycles run and thrown away, so lazy styles, caches and JIT tiers are in place. */
const WARMUP = 2;

/** Cycles measured after the warm-up. */
const MEASURED = 5;

/**
 * The longest one driver call may take. The app gives up waiting for rest after
 * 3 s, but a step can wait on something of its own that never comes.
 */
const CALL_LIMIT = 30_000;

/**
 * How far a count may sit above its baseline: half as much again, plus ten.
 * The ten is for the small counts, where one more frame of a transition is a
 * large share of the whole.
 */
const TOLERANCE = { ratio: 1.5, slack: 10 } as const;

/**
 * Heap growth per cycle, in bytes, below which the heap is never a failure.
 * V8 is still warming up in the measured cycles: a heavy fixture that leaks
 * nothing climbs about 150 kB a cycle here and flattens after a dozen more.
 */
const HEAP_SLOPE = 512 * 1024;

/** How close to a straight line the heap series has to be before its slope counts. */
const HEAP_FIT = 0.95;

/**
 * Children of `<body>` that are created on first use and kept for the life of
 * the page: the overlay container, and the CDK's live region and description
 * store. What is inside them is still checked.
 */
const BODY_SINGLETONS: readonly RegExp[] = [
  /^div[^.]*\.cdk-overlay-container/,
  /^div[^.]*\.cdk-live-announcer-element/,
  /^div[^.]*\.cdk-describedby-message-container/,
];

const VIEWPORT = { width: 1280, height: 900 } as const;

type BenchWindow = Window & { readonly ngwrBench: BenchDriver };

/** What one step cost. Times in milliseconds. */
interface Cost {
  readonly script: number;
  readonly layout: number;
  readonly style: number;
  readonly layouts: number;
  readonly styles: number;
  readonly longTasks: number;
  readonly nodes: number;
  /** The step waited on an animation, so its layout and style counts follow the clock. */
  readonly clocked: boolean;
  /** Frames the app asked for while the step ran. */
  readonly frames: number;
}

/** The counts taken after one cycle, the fixture destroyed and the GC run. */
interface Sample {
  readonly nodes: number;
  readonly listeners: number;
  readonly documents: number;
  readonly heap: number;
  readonly timeouts: number;
  readonly intervals: number;
  readonly observers: number;
  readonly globalListeners: number;
}

interface Result {
  readonly fixture: BenchFixtureInfo;
  /** `mount`, each step, `unmount`: the median over the measured cycles. */
  readonly costs: ReadonlyMap<string, Cost>;
  readonly samples: readonly Sample[];
  readonly problems: readonly string[];
}

/** The counts the baseline holds for one step. */
interface BaselineCost {
  readonly layouts: number;
  readonly styles: number;
  readonly nodes: number;
}

type Baseline = Record<string, Record<string, BaselineCost>>;

const SERIES: readonly (readonly [keyof Sample, string])[] = [
  ['nodes', 'DOM nodes'],
  ['listeners', 'event listeners'],
  ['documents', 'documents'],
  ['timeouts', 'pending timeouts'],
  ['intervals', 'live intervals'],
  ['observers', 'live observers'],
  ['globalListeners', 'listeners on window, document and body'],
];

async function metrics(cdp: CDPSession): Promise<Record<string, number>> {
  const { metrics: list } = await cdp.send('Performance.getMetrics');
  return Object.fromEntries(list.map(metric => [metric.name, metric.value]));
}

async function sample(cdp: CDPSession, page: Page): Promise<Sample> {
  // More than once: the first pass frees wrappers, and only then the nodes they held.
  for (let pass = 0; pass < 3; pass++) await cdp.send('HeapProfiler.collectGarbage');
  const dom = await cdp.send('Memory.getDOMCounters');
  const heap = await cdp.send('Runtime.getHeapUsage');
  const live = await page.evaluate<BenchTracked>(() => (window as unknown as BenchWindow).ngwrBench.tracked());
  return {
    nodes: dom.nodes,
    listeners: dom.jsEventListeners,
    documents: dom.documents,
    heap: heap.usedSize,
    timeouts: live.timeouts,
    intervals: live.intervals,
    observers: live.observers,
    globalListeners: live.listeners,
  };
}

/** Runs one driver call and returns what it cost. */
async function measured(
  cdp: CDPSession,
  page: Page,
  action: 'mount' | 'step' | 'unmount',
  name: string
): Promise<Cost> {
  const before = await metrics(cdp);
  const label = name ? `${action} ${name}` : action;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`${label} took longer than ${CALL_LIMIT / 1000} s`)), CALL_LIMIT);
  });
  const call = page.evaluate(
    async ([what, arg]) => {
      const bench = (window as unknown as BenchWindow).ngwrBench;
      bench.longTasks();
      const clocked =
        what === 'mount' ? await bench.mount(arg) : what === 'step' ? await bench.step(arg) : await bench.unmount();
      return {
        longTasks: bench.longTasks().length,
        nodes: bench.page().nodes,
        clocked: clocked.animated,
        frames: clocked.frames,
      };
    },
    [action, name] as const
  );
  const after = await Promise.race([call, limit]).finally(() => clearTimeout(timer));
  const now = await metrics(cdp);
  const ms = (key: string): number => Math.round(((now[key] ?? 0) - (before[key] ?? 0)) * 10000) / 10;
  return {
    script: ms('ScriptDuration'),
    layout: ms('LayoutDuration'),
    style: ms('RecalcStyleDuration'),
    layouts: (now['LayoutCount'] ?? 0) - (before['LayoutCount'] ?? 0),
    styles: (now['RecalcStyleCount'] ?? 0) - (before['RecalcStyleCount'] ?? 0),
    ...after,
  };
}

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? 0;
}

function medianCost(costs: readonly Cost[]): Cost {
  const of = (key: Exclude<keyof Cost, 'clocked'>): number => median(costs.map(cost => cost[key]));
  return {
    script: of('script'),
    layout: of('layout'),
    style: of('style'),
    layouts: of('layouts'),
    styles: of('styles'),
    longTasks: of('longTasks'),
    nodes: of('nodes'),
    clocked: costs.some(cost => cost.clocked),
    frames: of('frames'),
  };
}

/**
 * Whether a series climbs cycle after cycle: it rose in all but at most one of
 * the intervals and never came back down. A cache filled once is a single rise.
 */
function grows(series: readonly number[]): boolean {
  let rises = 0;
  for (let i = 1; i < series.length; i++) {
    if (series[i]! < series[i - 1]!) return false;
    if (series[i]! > series[i - 1]!) rises++;
  }
  return rises >= series.length - 2;
}

/** The slope of the least-squares line through the heap series, when the series is close to one. */
function heapGrowth(series: readonly number[]): number {
  if (!grows(series)) return 0;
  const n = series.length;
  const meanX = (n - 1) / 2;
  const meanY = series.reduce((sum, value) => sum + value, 0) / n;
  let covariance = 0;
  let varianceX = 0;
  let varianceY = 0;
  series.forEach((value, x) => {
    covariance += (x - meanX) * (value - meanY);
    varianceX += (x - meanX) ** 2;
    varianceY += (value - meanY) ** 2;
  });
  const slope = covariance / varianceX;
  const fit = varianceY === 0 ? 0 : covariance ** 2 / (varianceX * varianceY);
  return fit >= HEAP_FIT && slope >= HEAP_SLOPE ? slope : 0;
}

function attributeChanges(label: string, before: BenchElementState, after: BenchElementState): string[] {
  const names = new Set([...Object.keys(before.attributes), ...Object.keys(after.attributes)]);
  const changes: string[] = [];
  for (const name of names) {
    // An emptied `style` or `class` stays on the element as an empty attribute.
    const emptied = name === 'style' || name === 'class' ? '' : undefined;
    const was = before.attributes[name] === emptied ? undefined : before.attributes[name];
    const is = after.attributes[name] === emptied ? undefined : after.attributes[name];
    if (was === is) continue;
    const from = was === undefined ? 'absent' : `"${was}"`;
    const to = is === undefined ? 'absent' : `"${is}"`;
    changes.push(`${label} ${name}: ${from} before, ${to} after`);
  }
  return changes;
}

/** What the destroyed fixture left on the page, against the page before it was first mounted. */
function leftovers(pristine: BenchPageState, now: BenchPageState, live: BenchTracked): string[] {
  const found: string[] = [];
  if (now.overlayPanes > 0) found.push(`${now.overlayPanes} .cdk-overlay-pane left in the document`);

  found.push(...attributeChanges('<html>', pristine.html, now.html));
  found.push(...attributeChanges('<body>', pristine.body, now.body));

  const known = pristine.children.map(child => child.element);
  for (const child of now.children) {
    const at = known.indexOf(child.element);
    if (at !== -1) {
      known.splice(at, 1);
      const before = pristine.children.find(candidate => candidate.element === child.element)!;
      found.push(...attributeChanges(`<body> child ${child.element}`, before, child));
    } else if (BODY_SINGLETONS.some(pattern => pattern.test(child.element))) {
      for (const name of ['inert', 'aria-hidden', 'style']) {
        if (child.attributes[name] !== undefined && (name !== 'style' || child.attributes[name]))
          found.push(`${child.element} kept ${name}="${child.attributes[name]}"`);
      }
    } else {
      found.push(`extra child of <body>: ${child.element}`);
    }
  }

  found.push(...live.added.map(line => `still live: ${line}`));
  return found;
}

async function run(browser: Browser, origin: string, fixture: BenchFixtureInfo): Promise<Result> {
  const context = await browser.newContext({ viewport: VIEWPORT });
  const page = await context.newPage();
  page.setDefaultTimeout(30_000);
  const problems = new Set<string>();
  const costs = new Map<string, Cost[]>();
  const samples: Sample[] = [];

  page.on('pageerror', error => problems.add(`page error: ${error.message.split('\n')[0]}`));
  page.on('console', message => {
    if (message.type() === 'error') problems.add(`console error: ${message.text().split('\n')[0]}`);
  });

  try {
    const cdp = await context.newCDPSession(page);
    await cdp.send('Performance.enable');
    await page.goto(origin, { waitUntil: 'networkidle' });
    await page.waitForFunction(() => 'ngwrBench' in window);
    const state = (): Promise<BenchPageState> =>
      page.evaluate(() => (window as unknown as BenchWindow).ngwrBench.page());
    const pristine = await state();

    for (let cycle = 0; cycle < WARMUP + MEASURED; cycle++) {
      const keep = cycle >= WARMUP;
      const record = (label: string, cost: Cost): void => {
        if (keep) costs.set(label, [...(costs.get(label) ?? []), cost]);
      };

      record('mount', await measured(cdp, page, 'mount', fixture.name));
      for (const name of fixture.steps) record(name, await measured(cdp, page, 'step', name));
      record('unmount', await measured(cdp, page, 'unmount', ''));

      // The last warm-up cycle is the point the measured ones are compared with.
      if (cycle >= WARMUP - 1) samples.push(await sample(cdp, page));
      if (keep) {
        const live = await page.evaluate(() => (window as unknown as BenchWindow).ngwrBench.tracked());
        for (const line of leftovers(pristine, await state(), live)) problems.add(line);
      }
    }

    for (const [key, label] of SERIES) {
      const series = samples.map(entry => entry[key]);
      if (series.at(-1)! > series[0]! && grows(series)) problems.add(`${label} grow every cycle: ${series.join(', ')}`);
    }
    const heap = samples.map(entry => entry.heap);
    const slope = heapGrowth(heap);
    if (slope > 0) {
      problems.add(
        `heap grows ${Math.round(slope / 1024)} kB a cycle: ${heap.map(bytes => Math.round(bytes / 1024)).join(', ')} kB`
      );
    }
  } catch (error) {
    problems.add(`did not finish: ${(error as Error).message.split('\n')[0]}`);
  } finally {
    await context.close();
  }

  return {
    fixture,
    costs: new Map([...costs].map(([label, list]) => [label, medianCost(list)])),
    samples,
    problems: [...problems],
  };
}

function total(cost: Cost): number {
  return cost.script + cost.layout + cost.style;
}

function ms(value: number): string {
  return `${value.toFixed(1)}ms`;
}

/** Milliseconds of work per frame the step saw, at least one frame. */
function perFrame(cost: Cost): number {
  return total(cost) / Math.max(cost.frames, 1);
}

function costLine(cost: Cost): string {
  const long = cost.longTasks > 0 ? `, ${cost.longTasks} long task(s)` : '';
  const clocked = cost.clocked ? `, animated, ${cost.frames} frames, ${perFrame(cost).toFixed(2)} ms/frame` : '';
  return (
    `script ${ms(cost.script)}, layout ${ms(cost.layout)} (${cost.layouts}), ` +
    `style ${ms(cost.style)} (${cost.styles}), ${cost.nodes} elements${long}${clocked}`
  );
}

function report(result: Result, verbose: boolean): void {
  const { fixture, samples, costs, problems } = result;
  const first = samples[0];
  const last = samples.at(-1);
  const drift =
    first && last
      ? `nodes ${last.nodes - first.nodes >= 0 ? '+' : ''}${last.nodes - first.nodes}, ` +
        `listeners ${last.listeners - first.listeners >= 0 ? '+' : ''}${last.listeners - first.listeners}, ` +
        `heap ${last.heap - first.heap >= 0 ? '+' : ''}${Math.round((last.heap - first.heap) / 1024)} kB`
      : 'not measured';
  const spent = [...costs.values()].reduce((sum, cost) => sum + total(cost), 0);
  info(`${problems.length > 0 ? '✘' : '✓'} ${fixture.name}: ${drift}, ${ms(spent)} a cycle`);
  for (const problem of problems) err(`    ${problem}`);
  if (!verbose) return;
  info(`    heap after each cycle: ${samples.map(entry => Math.round(entry.heap / 1024)).join(', ')} kB`);
  for (const [label, cost] of costs) info(`    ${label}: ${costLine(cost)}`);
}

function ranking(results: readonly Result[]): void {
  const fixtures = results
    .map(result => ({
      name: result.fixture.name,
      spent: [...result.costs.values()].reduce((sum, cost) => sum + total(cost), 0),
    }))
    .sort((a, b) => b.spent - a.spent)
    .slice(0, 10);
  const steps = results.flatMap(result =>
    [...result.costs].map(([label, cost]) => ({ name: `${result.fixture.name} ${label}`, cost }))
  );

  const plain = steps.filter(entry => !entry.cost.clocked);
  const animated = steps.filter(entry => entry.cost.clocked);

  info('\nMost expensive fixtures (script, layout and style over one cycle):');
  for (const entry of fixtures) info(`  ${ms(entry.spent).padStart(9)}  ${entry.name}`);
  info('\nMost expensive steps (not animated):');
  for (const entry of plain.sort((a, b) => total(b.cost) - total(a.cost)).slice(0, 10))
    info(`  ${ms(total(entry.cost)).padStart(9)}  ${entry.name}: ${costLine(entry.cost)}`);
  info('\nMost expensive animated steps, by time per frame:');
  for (const entry of animated.sort((a, b) => perFrame(b.cost) - perFrame(a.cost)).slice(0, 10))
    info(`  ${`${perFrame(entry.cost).toFixed(2)}ms`.padStart(9)}  ${entry.name}: ${costLine(entry.cost)}`);
}

function toBaseline(results: readonly Result[]): Baseline {
  const out: Baseline = {};
  for (const { fixture, costs, problems } of results) {
    if (costs.size === 0 || problems.some(problem => problem.startsWith('did not finish'))) continue;
    out[fixture.name] = Object.fromEntries(
      [...costs].map(([label, { layouts, styles, nodes }]) => [label, { layouts, styles, nodes }])
    );
  }
  return out;
}

function regressions(results: readonly Result[], baseline: Baseline): string[] {
  const found: string[] = [];
  const limit = (recorded: number): number => Math.ceil(recorded * TOLERANCE.ratio + TOLERANCE.slack);

  for (const { fixture, costs } of results) {
    // A fixture that animates on its own sees as many frames as the clock gives it.
    if (fixture.clocked || costs.size === 0) continue;
    const recorded = baseline[fixture.name];
    if (!recorded) {
      found.push(`  + ${fixture.name}: not in the baseline. Re-record with --update.`);
      continue;
    }
    for (const [label, cost] of costs) {
      // A step that waited on an animation sees as many frames as the clock gives it.
      if (cost.clocked) continue;
      const was = recorded[label];
      if (!was) {
        found.push(`  + ${fixture.name} ${label}: not in the baseline. Re-record with --update.`);
        continue;
      }
      for (const key of ['layouts', 'styles', 'nodes'] as const) {
        if (cost[key] > limit(was[key])) {
          found.push(
            `  ✘ ${fixture.name} ${label}: ${cost[key]} ${key}, ${was[key]} recorded (limit ${limit(was[key])}).`
          );
        }
      }
    }
  }
  return found;
}

async function main(): Promise<void> {
  const flags = parseFlags(
    'check:perf [--update] [--only=<regex>] [--dist] [--channel=<browser>] [--verbose]',
    {
      update: { type: 'boolean', default: false },
      only: { type: 'string', default: '' },
      dist: { type: 'boolean', default: false },
      channel: { type: 'string', default: env['NGWR_PERF_CHANNEL'] ?? '' },
      verbose: { type: 'boolean', default: false },
    },
    { note: '--channel=chrome (or NGWR_PERF_CHANNEL=chrome) drives the installed Chrome.' }
  );

  if (!flags.dist) step('ng build bench', 'pnpm', ['exec', 'ng', 'build', 'bench']);
  if (!existsSync(join(DIST, 'index.html'))) {
    err('\n✘ perf: dist/bench not found. Run without --dist to build it.\n');
    exit(1);
  }

  let only: RegExp;
  try {
    only = new RegExp(flags.only);
  } catch {
    err(`\n✘ perf: --only=${flags.only} is not a regular expression.\n`);
    return exit(1);
  }

  const results: Result[] = [];
  await withDistBrowser(
    '404',
    async ({ browser, origin }) => {
      const page = await browser.newPage();
      await page.goto(origin, { waitUntil: 'networkidle' });
      await page.waitForFunction(() => 'ngwrBench' in window);
      const all = await page.evaluate(() => (window as unknown as BenchWindow).ngwrBench.fixtures());
      await page.close();

      const targets = all.filter(fixture => only.test(fixture.name));
      if (targets.length === 0) {
        err(`\n✘ perf: no fixture matches --only=${flags.only}.\n`);
        exit(1);
      }
      info(`\n${targets.length} fixture(s), ${WARMUP} warm-up and ${MEASURED} measured cycle(s) each\n`);

      // A fresh tab for each, so one fixture's leak does not move the next one's numbers.
      for (const fixture of targets) {
        const result = await run(browser, origin, fixture);
        report(result, flags.verbose);
        results.push(result);
      }
    },
    { root: DIST, launch: flags.channel ? { channel: flags.channel } : {} }
  );

  ranking(results);

  const leaking = results.filter(result => result.problems.length > 0);
  if (leaking.length > 0) {
    err(`\n✘ ${leaking.length} fixture(s) leak or leave something behind:`);
    for (const { fixture, problems } of leaking) {
      err(`  ${fixture.name}`);
      for (const problem of problems) err(`    ${problem}`);
    }
  }

  if (flags.update) {
    const recorded = toBaseline(results);
    writeBaseline('perf', { ...readBaselineStrict<Baseline>('perf'), ...recorded });
    info(`\n✓ Recorded ${Object.keys(recorded).length} fixture(s) into scripts/baselines/perf.json`);
    if (leaking.length > 0) exit(1);
    return;
  }

  const baseline = readBaselineStrict<Baseline>('perf');
  if (!baseline) {
    err('\nNo baseline yet. Run `pnpm check:perf --update` and commit the result.');
    return exit(1);
  }

  const slower = regressions(results, baseline);
  if (slower.length > 0) {
    err('');
    slower.forEach(line => err(line));
    err(
      `\n✘ ${slower.length} count(s) above the baseline by more than ` +
        `x${TOLERANCE.ratio} + ${TOLERANCE.slack}. Intended? \`pnpm check:perf --update\` and commit the diff.`
    );
  }
  if (leaking.length > 0 || slower.length > 0) exit(1);
  info(`\n✓ No leak and no count above its baseline (${results.length} fixture(s)).`);
}

await main();
