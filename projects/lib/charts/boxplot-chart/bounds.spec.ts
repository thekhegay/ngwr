import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrBoxplotChart } from './boxplot-chart';
import type { WrBoxplotGroup } from './types';

@Component({
  imports: [WrBoxplotChart],
  template: `<wr-boxplot-chart [groups]="groups" [min]="min()" [max]="max()" />`,
})
class Host {
  readonly groups: readonly WrBoxplotGroup[] = [
    { label: 'A', stats: { min: 20, q1: 30, median: 40, q3: 50, max: 60, outliers: [90] } },
  ];
  readonly min = signal<number | null>(null);
  readonly max = signal<number | null>(null);
}

/** `min` and `max` hold the value axis where they say. */
describe('WrBoxplotChart min and max', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const chart = (): HTMLElement => root().querySelector<HTMLElement>('wr-boxplot-chart')!;
  const ticks = (): string[] =>
    [...root().querySelectorAll('.wr-boxplot-chart__y-tick')].map(el => el.textContent.trim());
  const y = (selector: string): number =>
    Number.parseFloat(root().querySelector<HTMLElement>(selector)!.style.getPropertyValue('--wr-boxplot-chart-y'));

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('fits the axis to the marks, uncut, while neither is set', () => {
    expect(ticks()).toEqual(['100', '80', '60', '40', '20', '0']);
    expect(chart().classList).not.toContain('wr-boxplot-chart--bounded');
  });

  it('holds both ends where they are given', () => {
    host().min.set(0);
    host().max.set(200);
    fixture.detectChanges();

    expect(ticks()).toEqual(['200', '150', '100', '50', '0']);
    expect(y('.wr-boxplot-chart__median')).toBe(80);
  });

  it('marks the chart so the stylesheet cuts a mark that lies past an end', () => {
    host().max.set(80);
    fixture.detectChanges();

    expect(chart().classList).toContain('wr-boxplot-chart--bounded');
    // The outlier at 90 is above the axis: its y is above the drawing.
    expect(y('.wr-boxplot-chart__outlier')).toBeLessThan(0);
    expect(root().querySelector('.wr-boxplot-chart__outlier')!.getAttribute('data-value')).toBe('90');
  });
});
