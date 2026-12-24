import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { wrLineChartCurves, wrLineChartSlopes } from './internal/smooth';
import { WrLineChart } from './line-chart';
import type { WrLineSeries } from './types';

/**
 * `smooth`: each line as a monotone cubic through its points. The drawing is a fixed
 * 600×300 viewBox, so a path's `d` is read as numbers: where a curve starts and ends,
 * and where it runs in between, sampled along every cubic.
 *
 * The default series peaks at 10 on an axis from 0 to 12.5, so 10 sits at y = 60 and 4
 * at y = 204.
 */
@Component({
  imports: [WrLineChart],
  template: `
    <wr-line-chart
      [series]="series()"
      [smooth]="smooth()"
      [showArea]="showArea()"
      [stacked]="stacked()"
      [showDots]="showDots()"
      [min]="min()"
      [max]="max()"
    />
  `,
})
class Host {
  readonly series = signal<readonly WrLineSeries[]>([{ label: 'Visits', data: [0, 0, 10, 10, 4] }]);
  readonly smooth = signal(true);
  readonly showArea = signal(false);
  readonly stacked = signal(false);
  readonly showDots = signal(true);
  readonly min = signal<number | null>(null);
  readonly max = signal<number | null>(null);
}

interface Point {
  readonly x: number;
  readonly y: number;
}

/** One drawn step: a cubic, or a straight line as a cubic with its control points on it. */
type Cubic = readonly [Point, Point, Point, Point];

/** The steps of a path, a list per subpath. */
function subpaths(d: string): Cubic[][] {
  const out: Cubic[][] = [];
  const tokens = d.match(/[MLCZ]|-?[\d.]+/g) ?? [];
  let at: Point = { x: 0, y: 0 };
  let i = 0;
  const point = (): Point => ({ x: Number(tokens[i++]), y: Number(tokens[i++]) });
  while (i < tokens.length) {
    const command = tokens[i++];
    if (command === 'M') {
      at = point();
      out.push([]);
    } else if (command === 'L') {
      const to = point();
      out.at(-1)?.push([at, at, to, to]);
      at = to;
    } else if (command === 'C') {
      const a = point();
      const b = point();
      const to = point();
      out.at(-1)?.push([at, a, b, to]);
      at = to;
    }
  }
  return out;
}

function sample([a, b, c, d]: Cubic, t: number): Point {
  const u = 1 - t;
  const mix = (p: number, q: number, r: number, s: number): number =>
    u * u * u * p + 3 * u * u * t * q + 3 * u * t * t * r + t * t * t * s;
  return { x: mix(a.x, b.x, c.x, d.x), y: mix(a.y, b.y, c.y, d.y) };
}

const STEPS = Array.from({ length: 21 }, (_, i) => i / 20);

describe('WrLineChart smooth', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const chart = (): HTMLElement => root().querySelector<HTMLElement>('wr-line-chart')!;
  const lines = (): string[] => [...root().querySelectorAll('.wr-line-chart__line')].map(l => l.getAttribute('d')!);
  const areas = (): string[] => [...root().querySelectorAll('.wr-line-chart__area')].map(a => a.getAttribute('d')!);
  const dots = (): string[] => [...root().querySelectorAll('.wr-line-chart__dot')].map(a => a.getAttribute('d')!);

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('is off by default, and draws straight lines then', async () => {
    const plain = TestBed.createComponent(WrLineChart);
    plain.componentRef.setInput('series', host().series());
    await plain.whenStable();
    const element = plain.nativeElement as HTMLElement;
    expect(element.classList.contains('wr-line-chart--smooth')).toBe(false);
    const d = element.querySelector('.wr-line-chart__line')!.getAttribute('d')!;
    expect(d).toBe('M 0.00 300.00 L 150.00 300.00 L 300.00 60.00 L 450.00 60.00 L 600.00 204.00');
  });

  it('takes the attribute alone, and marks the host', async () => {
    @Component({ imports: [WrLineChart], template: `<wr-line-chart smooth [series]="series" />` })
    class Bare {
      readonly series: readonly WrLineSeries[] = [{ label: 'A', data: [1, 3, 2] }];
    }
    const bare = TestBed.createComponent(Bare);
    await bare.whenStable();
    const element = (bare.nativeElement as HTMLElement).querySelector('wr-line-chart')!;
    expect(element.classList.contains('wr-line-chart--smooth')).toBe(true);
    expect(element.querySelector('.wr-line-chart__line')!.getAttribute('d')).toContain('C');
  });

  it('draws a cubic for every step, through every point', () => {
    expect(chart().classList.contains('wr-line-chart--smooth')).toBe(true);
    const [steps] = subpaths(lines()[0]);
    expect(lines()[0]).not.toContain('L');
    expect(steps).toHaveLength(4);
    expect(steps.map(step => step[0])).toEqual([
      { x: 0, y: 300 },
      { x: 150, y: 300 },
      { x: 300, y: 60 },
      { x: 450, y: 60 },
    ]);
    expect(steps.at(-1)![3]).toEqual({ x: 600, y: 204 });
  });

  it('never leaves the range of the two points a step runs between', () => {
    host().series.set([{ label: 'A', data: [3, 3, 40, 41, 2, 2, 19, 0, 0, 35] }]);
    fixture.detectChanges();
    for (const step of subpaths(lines()[0])[0]) {
      const low = Math.min(step[0].y, step[3].y);
      const high = Math.max(step[0].y, step[3].y);
      let previous = step[0].y;
      const rising = step[3].y >= step[0].y;
      for (const t of STEPS) {
        const { y } = sample(step, t);
        expect(y).toBeGreaterThanOrEqual(low - 0.011);
        expect(y).toBeLessThanOrEqual(high + 0.011);
        // Monotone along the step, so no wave either.
        if (rising) expect(y).toBeGreaterThanOrEqual(previous - 0.011);
        else expect(y).toBeLessThanOrEqual(previous + 0.011);
        previous = y;
      }
    }
  });

  it('keeps a flat run flat beside a jump', () => {
    const [steps] = subpaths(lines()[0]);
    for (const t of STEPS) {
      expect(sample(steps[0], t).y).toBeCloseTo(300, 6);
      expect(sample(steps[2], t).y).toBeCloseTo(60, 6);
    }
  });

  it('keeps a gap a gap, and a lone point visible', () => {
    host().series.set([{ label: 'A', data: [1, 2, 3, Number.NaN, 5, Number.NaN, 4, 6] }]);
    host().showDots.set(false);
    fixture.detectChanges();
    const d = lines()[0];
    const runs = subpaths(d);
    expect(runs).toHaveLength(3);
    expect(runs.map(run => run.length)).toEqual([2, 1, 1]);
    // The lone point is a line of no length, which the round cap paints.
    expect(d).toContain('M 342.86 112.50 L 342.86 112.50');
    expect(root().querySelector('.wr-line-chart__line')!.hasAttribute('data-wr-lone')).toBe(true);
    // No cubic crosses a hole: the run before it ends at its own last point.
    expect(runs[0].at(-1)![3].x).toBeCloseTo(171.43, 2);
    expect(runs[2][0][0].x).toBeCloseTo(514.29, 2);
  });

  it('leaves the dots on the points themselves', () => {
    const smooth = dots()[0];
    host().smooth.set(false);
    fixture.detectChanges();
    expect(dots()[0]).toBe(smooth);
    expect(smooth).toBe(
      'M 0.00 300.00 h 0 M 150.00 300.00 h 0 M 300.00 60.00 h 0 M 450.00 60.00 h 0 M 600.00 204.00 h 0'
    );
  });

  it('fills under the same curve, down to zero', () => {
    host().showArea.set(true);
    fixture.detectChanges();
    const line = lines()[0];
    const area = areas()[0];
    expect(area.startsWith(line)).toBe(true);
    expect(area.slice(line.length)).toBe(
      ' L 600.00 300.00 L 450.00 300.00 L 300.00 300.00 L 150.00 300.00 L 0.00 300.00 Z'
    );
  });

  it('holds the axis where min and max say, as with straight lines', () => {
    host().min.set(0);
    host().max.set(20);
    fixture.detectChanges();
    expect(chart().classList.contains('wr-line-chart--bounded')).toBe(true);
    const [steps] = subpaths(lines()[0]);
    expect(steps[2][0]).toEqual({ x: 300, y: 150 });
  });

  describe('stacked', () => {
    const LOWER = [0, 10, 0, 10, 12, 30];
    const UPPER = [5, 0, 0, 8, 0.5, 0];

    beforeEach(() => {
      host().series.set([
        { label: 'Lower', data: LOWER },
        { label: 'Upper', data: UPPER },
      ]);
      host().stacked.set(true);
      host().showArea.set(true);
      fixture.detectChanges();
    });

    it('never draws a band thinner than zero, or thicker than at either point', () => {
      const lower = subpaths(lines()[0])[0];
      const upper = subpaths(lines()[1])[0];
      expect(upper).toHaveLength(5);
      // The drawing's units for one of value, off the last point of the lower line.
      const scale = (300 - lower[4][3].y) / LOWER[5];
      for (let step = 0; step < upper.length; step++) {
        const most = Math.max(UPPER[step], UPPER[step + 1]) * scale;
        for (const t of STEPS) {
          // The drawing's y grows downwards, so the upper line has the smaller y.
          const thickness = sample(lower[step], t).y - sample(upper[step], t).y;
          expect(thickness, `step ${step} at ${t}`).toBeGreaterThanOrEqual(-0.011);
          expect(thickness, `step ${step} at ${t}`).toBeLessThanOrEqual(most + 0.011);
        }
      }
    });

    it('closes a band of zero on the line below it', () => {
      const lower = subpaths(lines()[0])[0];
      const upper = subpaths(lines()[1])[0];
      // Both ends of the second step are zero in the upper series.
      for (const t of STEPS) expect(sample(upper[1], t).y).toBeCloseTo(sample(lower[1], t).y, 1);
    });

    it('keeps the top line monotone between two totals', () => {
      for (const step of subpaths(lines()[1])[0]) {
        const low = Math.min(step[0].y, step[3].y);
        const high = Math.max(step[0].y, step[3].y);
        for (const t of STEPS) {
          const { y } = sample(step, t);
          expect(y).toBeGreaterThanOrEqual(low - 0.011);
          expect(y).toBeLessThanOrEqual(high + 0.011);
        }
      }
    });

    it('stands the upper fill on the curve of the line below', () => {
      const lower = subpaths(lines()[0])[0];
      const fill = subpaths(areas()[1])[0];
      // Five steps along the top, one down the far end, five back along the base.
      expect(fill).toHaveLength(11);
      const back = fill.slice(6);
      for (let step = 0; step < 5; step++) {
        const along = lower[4 - step];
        for (const t of STEPS) {
          const a = sample(back[step], t);
          const b = sample(along, 1 - t);
          expect(a.x).toBeCloseTo(b.x, 1);
          expect(a.y).toBeCloseTo(b.y, 1);
        }
      }
    });

    it('keeps the fill of the first band on a straight zero', () => {
      const back = subpaths(areas()[0])[0].slice(6);
      expect(back).toHaveLength(5);
      for (const step of back) for (const t of STEPS) expect(sample(step, t).y).toBeCloseTo(300, 6);
    });
  });

  it('draws a series dense enough to be thinned straight, from the thinned points', () => {
    // No layout in a unit test: the drawing is taken to be 560px, so past 1120 points a
    // column keeps four of them.
    const data = Array.from({ length: 6000 }, (_, i) => Math.sin(i / 40) * 50 + (i % 7));
    host().series.set([{ label: 'Dense', data }]);
    fixture.detectChanges();
    const d = lines()[0];
    expect(d).not.toContain('C');
    expect(subpaths(d)[0].length).toBeLessThan(560 * 4);
  });
});

describe('wrLineChartSlopes', () => {
  it('is flat at a local extreme and on a plateau', () => {
    expect(wrLineChartSlopes([0, 5, 0])[1]).toBe(0);
    expect(wrLineChartSlopes([0, 5, 5, 9]).slice(1, 3)).toEqual([0, 0]);
  });

  it('follows a straight run', () => {
    expect(wrLineChartSlopes([1, 3, 5, 7])).toEqual([2, 2, 2, 2]);
    expect(wrLineChartSlopes([1, 4])).toEqual([3, 3]);
  });

  it('is never steeper than three rises, which keeps a step monotone', () => {
    const values = [0, 1, 20, 21, 100, 0, -3, -3.5];
    const slopes = wrLineChartSlopes(values);
    for (let i = 0; i + 1 < values.length; i++) {
      const rise = values[i + 1] - values[i];
      for (const slope of [slopes[i], slopes[i + 1]]) {
        expect(slope * rise).toBeGreaterThanOrEqual(0);
        expect(Math.abs(slope)).toBeLessThanOrEqual(3 * Math.abs(rise) + 1e-9);
      }
    }
  });

  it('answers for one point and for none', () => {
    expect(wrLineChartSlopes([4])).toEqual([0]);
    expect(wrLineChartSlopes([])).toEqual([]);
  });
});

describe('wrLineChartCurves', () => {
  it('leaves a line that is not stacked its own slopes, and no base', () => {
    const [curve] = wrLineChartCurves([{ data: [0, 4, 0], tops: [0, 4, 0], bases: null }]);
    expect(curve.baseAfter).toBeNull();
    expect(curve.after).toEqual(curve.before);
    expect(curve.after[1]).toBe(0);
  });

  it('gives a band over a hole in the line below a straight edge', () => {
    const [, upper] = wrLineChartCurves([
      { data: [2, null, 2], tops: [2, null, 2], bases: [0, null, 0] },
      { data: [1, 1, 1], tops: [3, 1, 3], bases: [2, 0, 2] },
    ]);
    expect(upper.baseAfter?.[0]).toBe(-2);
    expect(upper.baseBefore?.[1]).toBe(-2);
    // The band is as thick at both ends, so the line runs beside its base.
    expect(upper.after[0]).toBe(-2);
    expect(upper.before[1]).toBe(-2);
  });
});
