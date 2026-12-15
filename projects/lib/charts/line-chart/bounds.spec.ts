import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrLineChart } from './line-chart';
import type { WrLineSeries } from './types';

@Component({
  imports: [WrLineChart],
  template: `<wr-line-chart [series]="series()" [min]="min()" [max]="max()" dataTable />`,
})
class Host {
  readonly series = signal<readonly WrLineSeries[]>([{ label: 'Uptime', data: [62, 70, 81] }]);
  readonly min = signal<number | string | null>(null);
  readonly max = signal<number | string | null>(null);
}

/**
 * `min` and `max` hold the y axis where they say. The drawing is a fixed 600×300 viewBox,
 * so on an axis from 0 to 100 a value v sits at y = (100 − v) × 3.
 */
describe('WrLineChart min and max', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const chart = (): HTMLElement => root().querySelector<HTMLElement>('wr-line-chart')!;
  const ticks = (): string[] =>
    [...root().querySelectorAll<HTMLElement>('.wr-line-chart__tick')].map(el => el.textContent.trim());
  /** The y of each point of the line, in viewBox units. */
  const ys = (): number[] =>
    [
      ...root()
        .querySelector('path.wr-line-chart__line')!
        .getAttribute('d')!
        .matchAll(/[ML] ?\S+[ ,](\S+)/g),
    ].map(match => Number(match[1]));
  const cells = (): string[] =>
    [...root().querySelectorAll('.wr-chart-table tbody td')].map(el => el.textContent.trim());

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('fits the axis to the data, uncut, while neither is set', () => {
    expect(ticks()).toEqual(['100', '75', '50', '25', '0']);
    expect(chart().classList).not.toContain('wr-line-chart--bounded');

    host().series.set([{ label: 'Uptime', data: [3, 20, 35] }]);
    fixture.detectChanges();
    expect(ticks()).toEqual(['40', '30', '20', '10', '0']);
  });

  it('holds a percentage line on 0 to 100 whatever it reads', () => {
    host().series.set([{ label: 'Uptime', data: [3, 20, 35] }]);
    host().min.set(0);
    host().max.set(100);
    fixture.detectChanges();

    expect(ticks()).toEqual(['100', '75', '50', '25', '0']);
    expect(ys()).toEqual([291, 240, 195]);
  });

  it('holds one end and fits the other', () => {
    host().min.set(50);
    fixture.detectChanges();

    expect(ticks()).toEqual(['90', '80', '70', '60', '50']);
  });

  it('cuts a point past a bound at the plot, and still tables its value', () => {
    host().max.set(70);
    fixture.detectChanges();

    expect(chart().classList).toContain('wr-line-chart--bounded');
    // 81 is above the axis: its y is above the drawing, where the stylesheet cuts it.
    expect(ys()[2]).toBeLessThan(0);
    expect(cells()).toEqual(['62', '70', '81']);
  });

  it('reads a bound from an attribute, and an empty one as none', () => {
    host().max.set('200');
    fixture.detectChanges();
    expect(ticks()[0]).toBe('200');

    host().max.set('');
    fixture.detectChanges();
    expect(ticks()[0]).toBe('100');
    expect(chart().classList).not.toContain('wr-line-chart--bounded');
  });
});
