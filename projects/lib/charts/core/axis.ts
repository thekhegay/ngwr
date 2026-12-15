/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { wrRound } from 'ngwr/utils';

import type { WrChartAxis, WrChartAxisOptions } from './types';

/** How many gaps an axis aims for by default. Five labels, four gaps. */
const TICK_COUNT = 4;

/** The axis drawn when there is no data to fit: 0 to 1 in quarters, the line chart's empty frame. */
const EMPTY: WrChartAxis = { min: 0, max: 1, step: 0.25, ticks: [1, 0.75, 0.5, 0.25, 0] };

/** The rungs of the {@link niceStep} ladder within one decade, from the top: 1, 0.5, 0.25 and 0.2 of it. */
const LADDER = [1, 0.5, 0.25, 0.2] as const;

/**
 * How many fraction digits a tick on an axis stepping by `step` is rounded to: two past
 * the step's own leading digit, and never fewer than six or more than fifteen.
 *
 * It was a fixed six, which cannot write a tick finer than a millionth: an axis stepping
 * by 2.5e-7 — a micro-priced asset — came back as five ticks of `0.000013` and
 * `0.000012`, one stepping by 5e-10 as five zeros, and one stepping by 2.5e-6 put two of
 * its gridlines at the wrong height. Every tick is a whole multiple of the step, whose
 * last digit is at most one place past its leading one (2.5, and 0.25 on the
 * centred axis' ladder, two), so two past the leading digit writes every tick exactly.
 * The floor of six keeps every axis that was already exact bit for bit what it was,
 * and keeps a step no rung divides — a third, centred — at the six it always had.
 */
function tickDigits(step: number): number {
  return Math.min(15, Math.max(6, Math.ceil(-Math.log10(step)) + 2));
}

/**
 * The `symmetric` axis for data with no span: the value in the MIDDLE, as a tick of
 * its own, with one step either side.
 *
 * Snapped outward, a flat range keeps its value inside the frame but not at its
 * centre: a lone 120 lands on an axis from 100 to 150, two fifths of the way up. The
 * step here is the largest rung of the same ladder that is at most a quarter of the
 * value and divides it exactly, so all three ticks are round: 100 / 120 / 140,
 * 4 / 5 / 6, 1234 / 1234.5 / 1235. Zero has no magnitude to take a quarter of, and
 * reads −1 / 0 / 1; a value no rung divides within twelve decades takes a quarter
 * of itself.
 */
function centredAxis(value: number): WrChartAxis {
  const magnitude = Math.abs(value);
  let step = magnitude === 0 ? 1 : magnitude / 4;
  if (magnitude > 0) {
    const top = Math.ceil(Math.log10(magnitude / 4));
    search: for (let exponent = top; exponent > top - 12; exponent--) {
      for (const rung of LADDER) {
        const candidate = rung * 10 ** exponent;
        if (candidate > magnitude / 4) continue;
        const ratio = value / candidate;
        if (Math.abs(ratio - Math.round(ratio)) < 1e-9) {
          step = candidate;
          break search;
        }
      }
    }
  }
  const digits = tickDigits(step);
  return {
    min: value - step,
    max: value + step,
    step,
    ticks: [wrRound(value + step, digits), value, wrRound(value - step, digits)],
  };
}

/** A bound as given, or `null` for none: `null`, `undefined` and anything not finite. */
function finite(value: number | null | undefined): number | null {
  return typeof value === 'number' && Number.isFinite(value) ? value : null;
}

/** How many gaps the axis aims for. */
function tickCount(options: WrChartAxisOptions): number {
  return options.tickCount !== undefined && options.tickCount >= 1 ? Math.round(options.tickCount) : TICK_COUNT;
}

/** A value in steps, where a quotient a hair off a whole number (0.3 / 0.025 is 11.999999999999998) is that number. */
function snapper(step: number): (value: number) => number {
  return value => {
    const q = value / step;
    return Math.abs(q - Math.round(q)) <= 8 * Number.EPSILON * Math.max(1, Math.abs(q)) ? Math.round(q) : q;
  };
}

/** More gaps than any axis draws: a span this many steps wide is a non-finite or absurd one. */
const MAX_GAPS = 10_000;

/**
 * Every tick from `top` down to `bottom`, both whole multiples of `step`.
 *
 * Floating-point: 0.1 + 0.2 walks past an exact bound, so count in integers and
 * multiply, and stop on the count rather than on `value >= min`.
 */
function ticksBetween(bottom: number, top: number, step: number): number[] {
  const digits = tickDigits(step);
  const gaps = Math.round((top - bottom) / step);
  if (!Number.isFinite(gaps) || gaps < 0 || gaps > MAX_GAPS) {
    return [top, bottom].filter((value, i, all) => Number.isFinite(value) && all.indexOf(value) === i);
  }
  const ticks: number[] = [];
  for (let i = 0; i <= gaps; i++) ticks.push(wrRound(top - i * step, digits));
  return ticks;
}

/**
 * The axis with one end or both held by `bounds`. A held end is the bound as given,
 * whatever the data: nothing is snapped or lifted there, and data past it is the
 * chart's to cut. The other end is fitted and snapped as usual. The step is still a
 * readable one, and the ticks are its whole multiples that fall inside the range, so a
 * bound that is not one of them has no tick of its own.
 *
 * Two bounds in the wrong order are swapped. A range left with no span, by one bound
 * past the data or by two equal ones, is given one above the lower end. `null` when
 * the bounds leave no span a number can hold (`min` at `Number.MAX_VALUE`, or ends
 * near ±1e308): the caller fits the data instead.
 */
function boundedAxis(
  min: number,
  max: number,
  options: WrChartAxisOptions,
  fixedMin: number | null,
  fixedMax: number | null
): WrChartAxis | null {
  if (fixedMin !== null && fixedMax !== null && fixedMin > fixedMax) [fixedMin, fixedMax] = [fixedMax, fixedMin];
  const hasData = Number.isFinite(min) && Number.isFinite(max);
  const dataLo = hasData ? Math.min(min, max) : (fixedMin ?? fixedMax ?? 0);
  const dataHi = hasData ? Math.max(min, max) : (fixedMax ?? fixedMin ?? 0);
  let lo = fixedMin ?? (options.includeZero ? Math.min(0, dataLo) : dataLo);
  let hi = fixedMax ?? (options.includeZero ? Math.max(0, dataHi) : dataHi);
  if (hi <= lo) {
    const room = Math.abs(fixedMin ?? fixedMax ?? 0) || 1;
    if (fixedMax !== null && fixedMin === null) lo = hi - room;
    else hi = lo + room;
  }
  if (!Number.isFinite(hi - lo)) return null;

  const step = niceStep((hi - lo) / tickCount(options));
  const snap = snapper(step);
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= step * 1e-9;
  let bottom = lo;
  let top = hi;
  if (fixedMin === null) {
    let bottomStep = Math.floor(snap(lo));
    if (options.symmetric && near(bottomStep * step, dataLo)) bottomStep -= 1;
    bottom = bottomStep * step;
  }
  if (fixedMax === null) {
    let topStep = Math.ceil(snap(hi));
    if (near(topStep * step, dataHi)) topStep += 1;
    top = topStep * step;
  }
  if (!Number.isFinite(top - bottom)) return null;
  const ticks = ticksBetween(Math.ceil(snap(bottom)) * step, Math.floor(snap(top)) * step, step).filter(
    tick => tick >= bottom - step * 1e-9 && tick <= top + step * 1e-9
  );
  return { min: bottom, max: top, step, ticks };
}

/**
 * The smallest 1 / 2 / 2.5 / 5 × 10ⁿ at or above `raw` — the conventional
 * nice-number ladder every plotting library uses to pick an axis step.
 *
 * `2.5` earns its place on the small end: without it a span that wants a step
 * of 2.1 jumps to 5 and the axis loses half its labels.
 */
export function niceStep(raw: number): number {
  if (!Number.isFinite(raw) || raw <= 0) return 1;
  const magnitude = 10 ** Math.floor(Math.log10(raw));
  const normalised = raw / magnitude;
  const nice = normalised <= 1 ? 1 : normalised <= 2 ? 2 : normalised <= 2.5 ? 2.5 : normalised <= 5 ? 5 : 10;
  return nice * magnitude;
}

/**
 * A value axis for data running from `min` to `max`, SNAPPED to a readable step —
 * and the snapping is the point.
 *
 * The line chart's axis used to be "the data's max plus 10%, divided into four",
 * which lands on a round number almost never: seven integers between 3 and 35 gave
 * an axis reading 38.2 / 28.7 / 19.1 / 9.6 / 0. A chart's axis is the one part of it
 * a reader is supposed to do arithmetic against.
 *
 * So the step is rounded UP to the nearest 1, 2, 2.5 or 5 times a power of ten —
 * the conventional nice-number ladder — and the bounds are then snapped outward to
 * whole multiples of it. The same 3..35 reads 0 / 10 / 20 / 30 / 40. Snapping
 * outward replaces the old 10% padding, and where the peak still lands exactly on
 * the top it is lifted a step, since a line that ends on the frame reads as clipped.
 * `symmetric` does the same at the bottom.
 *
 * A flat range has no span to divide, so it is given its own magnitude as one (or 1,
 * at zero). With `symmetric` it is centred instead: the value is the middle of three
 * ticks, a round step on either side, whatever `tickCount` asks for. Non-finite
 * bounds, the `Math.min()` / `Math.max()` of no data, give the empty frame from 0 to
 * 1. Bounds handed in the wrong order are swapped.
 *
 * The line chart's own rule, which floors its axis at zero and never lifts it to
 * zero from below, is `wrChartAxis(Math.min(0, min), max)`: an all-negative series
 * keeps an axis that ends just above its peak. `includeZero` is the other reading,
 * zero inside the range on either side, which an area needs for its baseline.
 *
 * `bounds` holds one end or both at a value the chart was given, whatever the data.
 *
 * @internal
 */
export function wrChartAxis(min: number, max: number, options: WrChartAxisOptions = {}): WrChartAxis {
  const fixedMin = finite(options.bounds?.min);
  const fixedMax = finite(options.bounds?.max);
  const bounded = fixedMin !== null || fixedMax !== null ? boundedAxis(min, max, options, fixedMin, fixedMax) : null;
  if (bounded) return bounded;
  if (!Number.isFinite(min) || !Number.isFinite(max)) return EMPTY;
  const dataLo = Math.min(min, max);
  const dataHi = Math.max(min, max);
  const lo = options.includeZero ? Math.min(0, dataLo) : dataLo;
  const hi = options.includeZero ? Math.max(0, dataHi) : dataHi;
  // A scale with no baseline has no reason to put a lone value anywhere but the middle.
  if (options.symmetric && lo === hi) return centredAxis(lo);

  const count = tickCount(options);
  // A flat series has no span to divide, so give it one rather than a zero step.
  const span = hi - lo || Math.abs(hi) || 1;
  const step = niceStep(span / count);
  const snap = snapper(step);
  const near = (a: number, b: number): boolean => Math.abs(a - b) <= step * 1e-9;
  let bottomStep = Math.floor(snap(lo));
  let topStep = Math.ceil(snap(hi));
  // The data's peak sitting exactly on the frame reads as clipped, so lift the
  // ceiling by one step when the snap did not already do it. Measured against the
  // DATA, so a zero that only `includeZero` put at the top is not lifted: nothing
  // sits on it. `symmetric` holds the bottom to the same rule.
  if (near(topStep * step, dataHi)) topStep += 1;
  if (options.symmetric && near(bottomStep * step, dataLo)) bottomStep -= 1;
  const bottom = bottomStep * step;
  const top = topStep * step;
  return { min: bottom, max: top, step, ticks: ticksBetween(bottom, top, step) };
}

/**
 * A chart's `min` / `max` input: a number, or `null` for the end fitted to the data.
 * `null`, `undefined`, an empty attribute and anything that is not a finite number
 * all read as `null`.
 *
 * @internal
 */
export function wrCoerceChartBound(value: unknown): number | null {
  if (value === null || value === undefined || value === '') return null;
  const bound = Number(value);
  return Number.isFinite(bound) ? bound : null;
}
