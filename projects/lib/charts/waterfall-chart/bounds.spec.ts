import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import type { WrWaterfallStep } from './types';
import { WrWaterfallChart } from './waterfall-chart';

@Component({
  imports: [WrWaterfallChart],
  template: `<wr-waterfall-chart [steps]="steps" [min]="min()" [max]="max()" />`,
})
class Host {
  readonly steps: readonly WrWaterfallStep[] = [
    { label: 'Opening', value: 400, total: true },
    { label: 'Sales', value: 300 },
  ];
  readonly min = signal<number | null>(null);
  readonly max = signal<number | null>(null);
}

/** `min` and `max` hold the value axis where they say. */
describe('WrWaterfallChart min and max', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const ticks = (): string[] =>
    [...root().querySelectorAll('.wr-waterfall-chart__tick')].map(el => el.textContent.trim());
  const steps = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[data-step]')];
  const ends = (step: HTMLElement): [number, number] => [
    Number.parseFloat(step.style.getPropertyValue('--wr-waterfall-chart-lo')),
    Number.parseFloat(step.style.getPropertyValue('--wr-waterfall-chart-hi')),
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('fits the axis to the bars while neither is set', () => {
    expect(ticks()).toEqual(['800', '600', '400', '200', '0']);
    expect(ends(steps()[1])).toEqual([50, 87.5]);
  });

  it('holds both ends where they are given, zero or not', () => {
    host().min.set(200);
    host().max.set(1000);
    fixture.detectChanges();

    expect(ticks()).toEqual(['1K', '800', '600', '400', '200']);
    // The total stands on zero, which is under the axis: it is drawn from the edge.
    expect(ends(steps()[0])).toEqual([0, 25]);
    expect(ends(steps()[1])).toEqual([25, 62.5]);
  });

  it('draws a bar that reaches past an end to the edge, and still names its figures', () => {
    host().max.set(500);
    fixture.detectChanges();

    expect(ends(steps()[1])).toEqual([80, 100]);
    expect(steps()[1].getAttribute('data-step')).toBe('400 700');
    expect(steps()[1].getAttribute('aria-label')).toContain('700');
  });
});
