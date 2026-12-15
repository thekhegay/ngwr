import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrBarChart } from './bar-chart';
import type { WrBarChartDatum, WrBarSeries } from './types';

@Component({
  imports: [WrBarChart],
  template: `<wr-bar-chart
    [data]="data()"
    [series]="series()"
    [categories]="['Q1', 'Q2']"
    [min]="min()"
    [max]="max()"
  />`,
})
class Host {
  readonly data = signal<readonly WrBarChartDatum[]>([
    { label: 'Mon', value: 60 },
    { label: 'Tue', value: 80 },
  ]);
  readonly series = signal<readonly WrBarSeries[]>([]);
  readonly min = signal<number | null>(null);
  readonly max = signal(0);
}

/** `min` holds the low end of the value axis, as `max` holds the high one. */
describe('WrBarChart min', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const ticks = (): string[] =>
    [...root().querySelectorAll('.wr-bar-chart__tick:not(.wr-bar-chart__tick--probe)')].map(el =>
      el.textContent.trim()
    );
  const bars = (): [number, number][] =>
    [...root().querySelectorAll<HTMLElement>('.wr-bar-chart__bar, .wr-bar-chart__series-bar')].map(el => [
      Number.parseFloat(el.style.getPropertyValue('--wr-bar-chart-start')),
      Number.parseFloat(el.style.getPropertyValue('--wr-bar-chart-size')),
    ]);

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('stands the bars on zero while it is not set', () => {
    expect(ticks()).toEqual(['80', '60', '40', '20', '0']);
    expect(bars()).toEqual([
      [0, 0.75],
      [0, 1],
    ]);
  });

  it('starts the bars from a floor above zero', () => {
    host().min.set(40);
    host().max.set(100);
    fixture.detectChanges();

    expect(ticks()).toEqual(['100', '80', '60', '40']);
    // 60 is a third of the way from 40 to 100, and 80 two thirds.
    expect(bars()[0][0]).toBe(0);
    expect(bars()[0][1]).toBeCloseTo(1 / 3, 3);
    expect(bars()[1][1]).toBeCloseTo(2 / 3, 3);
  });

  it('draws a bar under the floor as nothing, and still names its figure', () => {
    host().min.set(70);
    fixture.detectChanges();

    expect(bars()[0]).toEqual([0, 0]);
    expect(root().querySelector('[aria-label*="Mon"]')!.getAttribute('aria-label')).toContain('60');
  });

  it('leaves room under the zero line for a floor below it', () => {
    host().min.set(-100);
    fixture.detectChanges();

    expect(ticks()).toEqual(['100', '50', '0', '-50', '-100']);
    expect(bars()).toEqual([
      [0.5, 0.3],
      [0.5, 0.4],
    ]);
  });

  it('holds the low end for series too, and cuts a bar that goes past it', () => {
    host().data.set([]);
    host().series.set([{ label: 'North', data: [-100, 50] }]);
    host().min.set(-50);
    host().max.set(50);
    fixture.detectChanges();

    expect(ticks()).toEqual(['50', '25', '0', '-25', '-50']);
    expect(bars()).toEqual([
      [0, 0.5],
      [0.5, 0.5],
    ]);
  });

  it('swaps the two ends given in the wrong order', () => {
    host().min.set(100);
    host().max.set(40);
    fixture.detectChanges();

    expect(ticks()).toEqual(['100', '80', '60', '40']);
  });
});
