/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/** A series as {@link wrLineChartCurves} reads it. */
interface Plotted {
  readonly data: readonly (number | null)[];
  readonly tops: readonly (number | null)[];
  readonly bases: readonly (number | null)[] | null;
}

/** The curve drawn over one step of x: its two ends and the slope at each. */
interface Segment {
  readonly from: number;
  readonly to: number;
  readonly after: number;
  readonly before: number;
}

/** `value` held between zero and three times `rise`: the slopes that keep a segment monotone. */
function within(value: number, shift: number, rise: number): number {
  const low = shift + Math.min(0, 3 * rise);
  const high = shift + Math.max(0, 3 * rise);
  return Math.min(high, Math.max(low, value));
}

/**
 * The slopes of a smooth series, per step of x and by position in its values. A segment
 * between two neighbouring points is a cubic that leaves the first at `after` and
 * reaches the second at `before`; the two differ at a point only where a stack bent the
 * curve to keep a band whole. `baseAfter` and `baseBefore` are the same for the edge the
 * band stands on, and `null` when the series is not stacked.
 *
 * @internal
 */
export interface WrLineChartCurve {
  readonly after: readonly number[];
  readonly before: readonly number[];
  readonly baseAfter: readonly number[] | null;
  readonly baseBefore: readonly number[] | null;
}

/**
 * The slopes of a monotone cubic through one unbroken run of values, a step of x apart
 * (Steffen, 1990). The curve passes through every value and never leaves the range of the
 * two it runs between, so it draws no peak the data does not have: a slope is zero at a
 * local extreme and at most twice the flatter of the two rises beside it.
 *
 * @internal
 */
export function wrLineChartSlopes(values: readonly number[]): number[] {
  const count = values.length;
  if (count < 2) return count === 1 ? [0] : [];
  const rise = (i: number): number => values[i + 1] - values[i];
  const slopes = new Array<number>(count);
  for (let i = 1; i < count - 1; i++) {
    const a = rise(i - 1);
    const b = rise(i);
    slopes[i] = (Math.sign(a) + Math.sign(b)) * Math.min(Math.abs(a), Math.abs(b), Math.abs(a + b) / 4);
  }
  if (count === 2) {
    slopes[0] = slopes[1] = rise(0);
  } else {
    slopes[0] = (3 * rise(0) - slopes[1]) / 2;
    slopes[count - 1] = (3 * rise(count - 2) - slopes[count - 2]) / 2;
  }
  return slopes;
}

/**
 * The curve of every series drawn `smooth`, in the order they are stacked.
 *
 * Each line is the monotone cubic through what the series is plotted at. Stacked, two
 * such curves have slopes of their own, and between two points where a band is thin or
 * empty the upper one would dip under the lower. So over every step the slopes of a line
 * are held to those of the edge its band stands on plus a monotone rise of the band's own
 * values: the band is never thinner than zero and never thicker than at either point,
 * and the line stays monotone, since both ranges always share a slope.
 *
 * @internal
 */
export function wrLineChartCurves(series: readonly Plotted[]): WrLineChartCurve[] {
  // What was drawn over each step so far: the edges a later band may stand on.
  const drawn: Segment[][] = [];
  return series.map(({ data, tops, bases }) => {
    const after: number[] = [];
    const before: number[] = [];
    const baseAfter: number[] | null = bases ? [] : null;
    const baseBefore: number[] | null = bases ? [] : null;

    let start = 0;
    while (start < tops.length) {
      if (tops[start] === null || tops[start] === undefined) {
        start++;
        continue;
      }
      let end = start;
      while (end + 1 < tops.length && tops[end + 1] !== null && tops[end + 1] !== undefined) end++;
      const slopes = wrLineChartSlopes(tops.slice(start, end + 1) as number[]);
      for (let i = start; i <= end; i++) after[i] = before[i] = slopes[i - start];
      start = end + 1;
    }

    if (!bases || !baseAfter || !baseBefore) return { after, before, baseAfter, baseBefore };

    for (let i = 0; i + 1 < tops.length; i++) {
      const from = tops[i];
      const to = tops[i + 1];
      const low = bases[i];
      const high = bases[i + 1];
      if (from === null || to === null || low === null || high === null) continue;
      if (from === undefined || to === undefined || low === undefined || high === undefined) continue;
      const below = drawn[i]?.findLast(segment => segment.from === low && segment.to === high);
      // No line runs under this step from end to end: the edge is straight.
      baseAfter[i] = below?.after ?? high - low;
      baseBefore[i + 1] = below?.before ?? high - low;
      const band = (data[i + 1] ?? 0) - (data[i] ?? 0);
      after[i] = within(after[i], baseAfter[i], band);
      before[i + 1] = within(before[i + 1], baseBefore[i + 1], band);
      (drawn[i] ??= []).push({ from, to, after: after[i], before: before[i + 1] });
    }
    return { after, before, baseAfter, baseBefore };
  });
}
