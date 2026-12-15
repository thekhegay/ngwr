import { describe, expect, it } from 'vitest';

import { wrChartAxis, niceStep } from './axis';

describe('niceStep', () => {
  it('climbs the 1 / 2 / 2.5 / 5 ladder at every magnitude', () => {
    expect([0.7, 1, 1.1, 2, 2.1, 2.5, 2.6, 5, 5.1].map(niceStep)).toEqual([1, 1, 2, 2, 2.5, 2.5, 5, 5, 10]);
    expect(niceStep(210)).toBe(250);
    expect(niceStep(0.0021)).toBeCloseTo(0.0025, 12);
  });

  it('answers 1 for a span it cannot divide', () => {
    expect([0, -3, Number.NaN, Number.POSITIVE_INFINITY].map(niceStep)).toEqual([1, 1, 1, 1]);
  });
});

describe('wrChartAxis', () => {
  it('snaps to a readable step and keeps the peak off the frame', () => {
    expect(wrChartAxis(0, 35)).toEqual({ min: 0, max: 40, step: 10, ticks: [40, 30, 20, 10, 0] });
    // 40 is a whole step: the peak would sit on the frame, so it is lifted.
    expect(wrChartAxis(0, 40).ticks).toEqual([50, 40, 30, 20, 10, 0]);
  });

  it('lists the ticks from the top down, rounded so a decimal step does not drift', () => {
    expect(wrChartAxis(0, 0.9).ticks).toEqual([1, 0.75, 0.5, 0.25, 0]);
    expect(wrChartAxis(0, 0.7).ticks).toEqual([0.8, 0.6, 0.4, 0.2, 0]);
  });

  it('lifts a peak that sits on the frame up to float noise', () => {
    // 0.3 / 0.1 is 2.9999999999999996 and the ceiling lands on 0.30000000000000004.
    expect(wrChartAxis(0.1, 0.3, { includeZero: true })).toEqual({
      min: 0,
      max: 0.4,
      step: 0.1,
      ticks: [0.4, 0.3, 0.2, 0.1, 0],
    });
    expect(wrChartAxis(0, 0.6).max).toBe(0.8);
    expect(wrChartAxis(0.2, 0.3)).toEqual({
      min: 0.2,
      max: 0.325,
      step: 0.025,
      ticks: [0.325, 0.3, 0.275, 0.25, 0.225, 0.2],
    });
  });

  it('does not overshoot by a step when the quotient is a hair above a whole number', () => {
    expect(wrChartAxis(0, 0.3, { tickCount: 12 }).max).toBe(0.325);
    expect(wrChartAxis(-0.3, 0.3, { symmetric: true }).min).toBeLessThan(-0.3);
  });

  it('gives a flat range a span instead of dividing by zero', () => {
    const flat = wrChartAxis(5, 5);
    expect(flat.step).toBeGreaterThan(0);
    expect(flat.ticks.every(Number.isFinite)).toBe(true);
    expect(wrChartAxis(0, 0)).toEqual({ min: 0, max: 0.25, step: 0.25, ticks: [0.25, 0] });
  });

  it('draws the empty frame for bounds that are not numbers', () => {
    const empty = { min: 0, max: 1, step: 0.25, ticks: [1, 0.75, 0.5, 0.25, 0] };
    expect(wrChartAxis(Math.min(), Math.max())).toEqual(empty);
    expect(wrChartAxis(Number.NaN, 3)).toEqual(empty);
  });

  it('swaps bounds handed in the wrong order', () => {
    expect(wrChartAxis(35, 0)).toEqual(wrChartAxis(0, 35));
  });

  it("is the line chart's axis when floored at zero by the caller", () => {
    // An all-negative series keeps an axis that ends just above its peak.
    expect(wrChartAxis(Math.min(0, -1050), -950).ticks).toEqual([-925, -950, -975, -1000, -1025, -1050]);
  });

  describe('includeZero', () => {
    it('reaches zero from either side', () => {
      expect(wrChartAxis(20, 35, { includeZero: true }).min).toBe(0);
      const negative = wrChartAxis(-35, -20, { includeZero: true });
      expect(negative.max).toBe(0);
      expect(negative.min).toBeLessThanOrEqual(-35);
    });

    it('does not lift a top that only zero sits on', () => {
      // No data reaches 0, so 0 is not a peak touching the frame.
      expect(wrChartAxis(-35, -20, { includeZero: true }).ticks).toEqual([0, -10, -20, -30, -40]);
      // Data that does reach it is lifted as usual.
      expect(wrChartAxis(-35, 0, { includeZero: true }).max).toBe(10);
    });

    it('spans a range that crosses zero as it was', () => {
      expect(wrChartAxis(-20, 40, { includeZero: true })).toEqual(wrChartAxis(-20, 40));
    });
  });

  describe('symmetric', () => {
    it('keeps data off the bottom frame as well as the top', () => {
      expect(wrChartAxis(10, 30).ticks).toEqual([35, 30, 25, 20, 15, 10]);
      expect(wrChartAxis(10, 30, { symmetric: true }).ticks).toEqual([35, 30, 25, 20, 15, 10, 5]);
    });

    it('centres a flat range on its value, as a tick of its own', () => {
      expect(wrChartAxis(5, 5, { symmetric: true })).toEqual({ min: 4, max: 6, step: 1, ticks: [6, 5, 4] });
      expect(wrChartAxis(0, 0, { symmetric: true })).toEqual({ min: -1, max: 1, step: 1, ticks: [1, 0, -1] });
      // Snapped outward instead, a lone 120 would sit on 100..150, two fifths of the way up.
      expect(wrChartAxis(120, 120, { symmetric: true }).ticks).toEqual([140, 120, 100]);
      expect(wrChartAxis(-120, -120, { symmetric: true }).ticks).toEqual([-100, -120, -140]);
    });

    it('takes the largest round step that divides a flat value, at most a quarter of it', () => {
      expect(wrChartAxis(0.3, 0.3, { symmetric: true }).ticks).toEqual([0.35, 0.3, 0.25]);
      expect(wrChartAxis(1234.5, 1234.5, { symmetric: true }).ticks).toEqual([1235, 1234.5, 1234]);
      // No rung divides a third within twelve decades, so it takes a quarter of itself.
      const third = wrChartAxis(1 / 3, 1 / 3, { symmetric: true });
      expect(third.step).toBeCloseTo(1 / 12, 12);
      expect(third.ticks[1]).toBe(1 / 3);
    });

    it('centres a flat range whatever tickCount asks for, and only when symmetric', () => {
      expect(wrChartAxis(5, 5, { symmetric: true, tickCount: 10 }).ticks).toEqual([6, 5, 4]);
      expect(wrChartAxis(120, 120)).toEqual({ min: 100, max: 150, step: 50, ticks: [150, 100] });
    });

    it('leaves a baseline from includeZero where it is', () => {
      expect(wrChartAxis(10, 30, { includeZero: true, symmetric: true }).min).toBe(0);
    });
  });

  it('rounds each tick to the step rather than to six digits, so a fine axis is exact', () => {
    // Six digits cannot write a tick of a step finer than a millionth: v15 read this one
    // 0.000013 / 0.000013 / 0.000013 / 0.000012 / 0.000012.
    expect(wrChartAxis(0.00001205, 0.00001291, { symmetric: true }).ticks).toEqual([
      0.000013, 0.00001275, 0.0000125, 0.00001225, 0.000012,
    ]);
    // Two of these were wrong — 0.000008 and 0.000003 — so two gridlines sat at the wrong height.
    expect(wrChartAxis(0.0000012, 0.0000098).ticks).toEqual([0.00001, 0.0000075, 0.000005, 0.0000025, 0]);
    // And these were all zero.
    expect(wrChartAxis(1e-9, 3e-9).ticks).toEqual([3.5e-9, 3e-9, 2.5e-9, 2e-9, 1.5e-9, 1e-9]);
    expect(wrChartAxis(1e-8, 5e-8).ticks).toEqual([6e-8, 5e-8, 4e-8, 3e-8, 2e-8, 1e-8]);
    // A flat value centred the same way: v15 read 0.000001 / 0.0000012 / 0.000001.
    expect(wrChartAxis(0.0000012, 0.0000012, { symmetric: true }).ticks).toEqual([0.0000014, 0.0000012, 0.000001]);
  });

  it('aims for another number of gaps when asked', () => {
    expect(wrChartAxis(0, 100, { tickCount: 2 }).step).toBe(50);
    expect(wrChartAxis(0, 100, { tickCount: 10 }).step).toBe(10);
    // Nonsense falls back to four.
    expect(wrChartAxis(0, 100, { tickCount: 0 }).step).toBe(wrChartAxis(0, 100).step);
  });

  describe('bounds', () => {
    it('holds both ends where they are given, whatever the data', () => {
      expect(wrChartAxis(62, 81, { bounds: { min: 0, max: 100 } })).toEqual({
        min: 0,
        max: 100,
        step: 25,
        ticks: [100, 75, 50, 25, 0],
      });
      // Data past a bound does not move it.
      expect(wrChartAxis(-40, 250, { bounds: { min: 0, max: 100 } })).toMatchObject({ min: 0, max: 100 });
    });

    it('holds one end and fits the other', () => {
      // The top is the data's, snapped and lifted off the peak as usual.
      expect(wrChartAxis(62, 80, { bounds: { min: 50 } })).toEqual({
        min: 50,
        max: 90,
        step: 10,
        ticks: [90, 80, 70, 60, 50],
      });
      expect(wrChartAxis(3, 35, { bounds: { max: 100 } })).toMatchObject({ min: 0, max: 100, step: 25 });
    });

    it('keeps the ticks on whole steps inside a range that does not end on one', () => {
      expect(wrChartAxis(0, 10, { bounds: { min: 5, max: 95 } })).toEqual({
        min: 5,
        max: 95,
        step: 25,
        ticks: [75, 50, 25],
      });
    });

    it('wins over includeZero and is never lifted off the data', () => {
      const axis = wrChartAxis(60, 100, { includeZero: true, symmetric: true, bounds: { min: 50, max: 100 } });
      expect(axis).toMatchObject({ min: 50, max: 100 });
    });

    it('swaps two bounds given in the wrong order', () => {
      expect(wrChartAxis(1, 2, { bounds: { min: 100, max: 0 } })).toMatchObject({ min: 0, max: 100 });
    });

    it('gives a range with no span one above its lower end', () => {
      expect(wrChartAxis(1, 2, { bounds: { min: 40, max: 40 } })).toMatchObject({ min: 40, max: 80 });
      // The data ends below the floor.
      expect(wrChartAxis(1, 2, { bounds: { min: 40 } })).toMatchObject({ min: 40, max: 80 });
      // The data starts above the ceiling.
      expect(wrChartAxis(8, 9, { bounds: { max: 4 } })).toMatchObject({ min: 0, max: 4 });
    });

    it('draws the bounds with no data, and the empty frame with only one of them', () => {
      expect(wrChartAxis(Number.NaN, Number.NaN, { bounds: { min: 0, max: 100 } }).ticks).toEqual([100, 75, 50, 25, 0]);
      expect(wrChartAxis(Number.NaN, Number.NaN, { bounds: { min: null, max: undefined } })).toEqual(
        wrChartAxis(Number.NaN, Number.NaN)
      );
    });

    it('reads a bound that is not finite as none', () => {
      expect(wrChartAxis(0, 35, { bounds: { min: Number.NaN, max: Number.POSITIVE_INFINITY } })).toEqual(
        wrChartAxis(0, 35)
      );
    });

    it.each([
      [{ min: 1e308 }],
      [{ min: Number.MAX_VALUE }],
      [{ max: -Number.MAX_VALUE }],
      [{ min: -1e308, max: 1e308 }],
    ])('fits the data when %o leaves no span a number can hold', bounds => {
      expect(wrChartAxis(100, 150, { bounds })).toEqual(wrChartAxis(100, 150));
    });

    it('keeps the ticks of a held range near the largest number', () => {
      const { ticks } = wrChartAxis(100, 150, { bounds: { min: 1e308, max: 1.1e308 } });
      expect(ticks.length).toBeGreaterThan(1);
      expect(ticks.every(Number.isFinite)).toBe(true);
    });

    it('draws no tick outside the held ends at a large offset', () => {
      const axis = wrChartAxis(1, 2, { bounds: { min: 100000000.1, max: 100000000.5 } });
      for (const tick of axis.ticks) {
        expect(tick).toBeGreaterThanOrEqual(100000000.1);
        expect(tick).toBeLessThanOrEqual(100000000.5);
      }
    });

    it('still snaps a quotient a hair off a whole number', () => {
      expect(wrChartAxis(0, 0.3, { bounds: { min: 0, max: 0.3 }, tickCount: 12 }).ticks).toContain(0.3);
    });
  });
});
