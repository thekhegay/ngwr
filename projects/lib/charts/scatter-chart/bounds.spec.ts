import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrScatterChart } from './scatter-chart';
import type { WrScatterSeries } from './types';

@Component({
  imports: [WrScatterChart],
  template: `
    <wr-scatter-chart [series]="series" [xMin]="xMin()" [xMax]="xMax()" [yMin]="yMin()" [yMax]="yMax()" dataTable />
  `,
})
class Host {
  readonly series: readonly WrScatterSeries[] = [
    {
      label: 'Laptops',
      data: [
        { x: 10, y: 100 },
        { x: 20, y: 120 },
        { x: 30, y: 140 },
      ],
    },
  ];
  readonly xMin = signal<number | null>(null);
  readonly xMax = signal<number | null>(null);
  readonly yMin = signal<number | null>(null);
  readonly yMax = signal<number | null>(null);
}

/** `xMin`, `xMax`, `yMin` and `yMax` hold an end of an axis where they say. */
describe('WrScatterChart axis bounds', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const labels = (selector: string): string[] =>
    [...root().querySelectorAll<HTMLElement>(selector)].map(el => el.textContent.trim());
  const yTicks = (): string[] => labels('.wr-scatter-chart__y-tick');
  const xTicks = (): string[] => labels('.wr-scatter-chart__x-tick');
  /** Every point drawn, as its x and y. */
  const points = (): string[] =>
    [...root().querySelectorAll('.wr-scatter-chart__point')].map(el =>
      el.getAttribute('data-point')!.split(' ').slice(0, 2).join(' ')
    );
  const place = (index: number): [string | null, string | null] => {
    const el = root().querySelectorAll('.wr-scatter-chart__point')[index];
    return [el.getAttribute('x'), el.getAttribute('y')];
  };
  const rows = (): number => root().querySelectorAll('.wr-chart-table tbody tr').length;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('fits both axes to the points while no end is held', () => {
    expect(xTicks()).toEqual(['5', '10', '15', '20', '25', '30', '35']);
    expect(yTicks()).toEqual(['150', '140', '130', '120', '110', '100', '90']);
    expect(points()).toHaveLength(3);
  });

  it('holds each end where it is given and places the points on that scale', () => {
    host().xMin.set(0);
    host().xMax.set(40);
    host().yMin.set(0);
    host().yMax.set(200);
    fixture.detectChanges();

    expect(xTicks()).toEqual(['0', '10', '20', '30', '40']);
    expect(yTicks()).toEqual(['200', '150', '100', '50', '0']);
    expect(place(0)).toEqual(['25%', '50%']);
  });

  it('keeps a point on a held end and leaves out the ones past it, which the table still lists', () => {
    host().xMax.set(20);
    host().yMin.set(100);
    fixture.detectChanges();

    expect(points()).toEqual(['10 100', '20 120']);
    expect(rows()).toBe(3);
  });
});
