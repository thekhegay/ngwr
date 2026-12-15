import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSparkline } from './sparkline';

@Component({
  imports: [WrSparkline],
  template: `<wr-sparkline ariaLabel="Latency" dataTable [data]="data()" [showArea]="showArea()" />`,
})
class Host {
  readonly data = signal<readonly number[]>([3, 4, Number.NaN, 6, 7]);
  readonly showArea = signal(false);
}

/**
 * A reading that is not a number keeps its slot. The viewBox is 100 wide with 2 of
 * padding, so five slots sit at x = 2, 26, 50, 74 and 98 whatever the readings are.
 */
describe('WrSparkline gaps', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const svg = (): SVGSVGElement => root().querySelector<SVGSVGElement>('svg')!;
  const d = (name: string): string => root().querySelector(`.wr-sparkline__${name}`)?.getAttribute('d') ?? '';
  /** The subpaths of a path, each as the x of its points. */
  const runs = (path: string): number[][] =>
    path
      .split('M')
      .slice(1)
      .map(sub => [...`M${sub}`.matchAll(/[ML] (\S+) \S+/g)].map(match => Number(match[1])));
  const rows = (): string[][] =>
    [...root().querySelectorAll('.wr-chart-table tbody tr')].map(row =>
      [...row.querySelectorAll('th, td')].map(cell => (cell.textContent ?? '').trim())
    );
  const set = (data: readonly number[]): void => {
    fixture.componentInstance.data.set(data);
    fixture.detectChanges();
  };
  const moveTo = (clientX: number): void => {
    svg().getBoundingClientRect = () => new DOMRect(0, 0, 100, 40);
    svg().dispatchEvent(new MouseEvent('mousemove', { clientX }));
    fixture.detectChanges();
  };
  const chipValue = (): string | null =>
    document.querySelector('.wr-chart-tooltip__value')?.textContent?.trim() ?? null;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('keeps five slots for five readings and breaks the line into two runs', () => {
    expect(runs(d('line'))).toEqual([
      [2, 26],
      [74, 98],
    ]);
    expect(d('line')).not.toContain('NaN');
  });

  it('draws what it drew before for a series with no gap', () => {
    set([3, 4, 5, 6, 7]);

    expect(runs(d('line'))).toEqual([[2, 26, 50, 74, 98]]);
    expect(d('line')).toBe('M 2.00 38.00 L 26.00 29.00 L 50.00 20.00 L 74.00 11.00 L 98.00 2.00');
  });

  it('scales to the readings there are', () => {
    // 3 is the lowest and 7 the highest, so they sit on the floor and the ceiling of the plot.
    expect(d('line')).toBe('M 2.00 38.00 L 26.00 29.00 M 74.00 11.00 L 98.00 2.00');
  });

  it('names the positions the readings are drawn at in the table', () => {
    expect(rows()).toEqual([
      ['1', '3'],
      ['2', '4'],
      ['4', '6'],
      ['5', '7'],
    ]);
  });

  it('fills under each run, and never across the gap', () => {
    fixture.componentInstance.showArea.set(true);
    fixture.detectChanges();

    expect(runs(d('area'))).toEqual([
      [2, 2, 26, 26],
      [74, 74, 98, 98],
    ]);
    expect(d('area').match(/Z/g)).toHaveLength(2);
  });

  it('repeats a reading with a gap on both sides, so the line still paints it', () => {
    set([3, Number.NaN, 5, Number.NaN, 7]);

    expect(runs(d('line'))).toEqual([
      [2, 2],
      [50, 50],
      [98, 98],
    ]);
  });

  it('fills nothing under a run of one point', () => {
    fixture.componentInstance.showArea.set(true);
    set([3, Number.NaN, 5, 6]);

    expect(d('area').match(/Z/g)).toHaveLength(1);
  });

  it('keeps a gap at either end as a slot', () => {
    set([Number.NaN, 4, 5, 6, Number.POSITIVE_INFINITY]);

    expect(runs(d('line'))).toEqual([[26, 50, 74]]);
    expect(rows().map(row => row[0])).toEqual(['2', '3', '4']);
  });

  it('puts the tip on the last reading there is', () => {
    set([3, 4, 5, Number.NaN, Number.NaN]);

    expect(d('tip')).toBe('M 50.00 2.00 h 0');
  });

  it('takes null for a gap, as a chart fed from an API meets it', () => {
    set([3, null as unknown as number, 5]);

    expect(runs(d('line'))).toEqual([
      [2, 2],
      [98, 98],
    ]);
  });

  it('reads the tooltip off the slot under the pointer', () => {
    moveTo(74);
    expect(chipValue()).toBe('6');
    expect(root().querySelector<HTMLElement>('.wr-sparkline__marker')!.style.left).not.toBe('');

    moveTo(26);
    expect(chipValue()).toBe('4');
  });

  it('shows no tooltip and no marker over a gap', () => {
    moveTo(50);

    expect(root().querySelector('.wr-sparkline__marker')).toBeNull();
    expect(chipValue()).toBeNull();
  });

  it('still shows the empty state when no reading is a number', () => {
    set([Number.NaN, Number.NaN]);

    expect(root().querySelector('.wr-chart-state--empty')).not.toBeNull();
    expect(d('line')).toBe('');
  });
});
