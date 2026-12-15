import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrCandlestickChart } from './candlestick-chart';
import type { WrCandlestickDatum } from './types';

@Component({
  imports: [WrCandlestickChart],
  template: `<wr-candlestick-chart [data]="data" [min]="min()" [max]="max()" />`,
})
class Host {
  readonly data: readonly WrCandlestickDatum[] = [
    { label: 'Mon', open: 110, high: 130, low: 100, close: 120 },
    { label: 'Tue', open: 120, high: 150, low: 110, close: 140 },
  ];
  readonly min = signal<number | null>(null);
  readonly max = signal<number | null>(null);
}

/** `min` and `max` hold the price axis where they say. */
describe('WrCandlestickChart min and max', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const chart = (): HTMLElement => root().querySelector<HTMLElement>('wr-candlestick-chart')!;
  const ticks = (): string[] =>
    [...root().querySelectorAll('.wr-candlestick-chart__y-tick')].map(el => el.textContent.trim());
  const candles = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-candlestick-chart__candle')];

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('fits the axis to the prices, uncut, while neither is set', () => {
    expect(ticks()).toEqual(['160', '140', '120', '100', '80']);
    expect(chart().classList).not.toContain('wr-candlestick-chart--bounded');
  });

  it('holds both ends where they are given', () => {
    host().min.set(0);
    host().max.set(200);
    fixture.detectChanges();

    expect(ticks()).toEqual(['200', '150', '100', '50', '0']);
    // Monday runs from 130 down to 100 on an axis of 200.
    expect(candles()[0].style.top).toBe('35%');
    expect(candles()[0].style.height).toBe('15%');
  });

  it('marks the chart so the stylesheet cuts a candle that reaches past an end', () => {
    host().max.set(140);
    fixture.detectChanges();

    expect(chart().classList).toContain('wr-candlestick-chart--bounded');
    // Tuesday's high of 150 is above the axis: its box starts above the drawing.
    expect(Number.parseFloat(candles()[1].style.top)).toBeLessThan(0);
    expect(candles()[1].getAttribute('data-candle')).toBe('1 120 150 110 140');
  });
});
