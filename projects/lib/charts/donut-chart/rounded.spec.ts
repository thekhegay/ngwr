import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrDonutChart } from './donut-chart';
import type { WrDonutSegment } from './types';

/**
 * `rounded`: both ends of a ring's slice as half circles inside the slice. The drawing is
 * a fixed 100×100 viewBox round (50, 50), so a slice's `d` is read as numbers.
 *
 * With `thickness` 30 the ring runs from radius 35 to 50: a cap is a half circle of 7.5
 * whose centre sits on radius 42.5, asin(7.5 / 42.5) = 10.16° inside the edge it touches.
 */
const SEGMENTS: readonly WrDonutSegment[] = [
  { label: 'Direct', value: 25 },
  { label: 'Search', value: 50 },
  { label: 'Social', value: 25 },
];

const INSET = (Math.asin(7.5 / 42.5) * 180) / Math.PI;

@Component({
  imports: [WrDonutChart],
  template: `
    <wr-donut-chart
      [segments]="segments()"
      [rounded]="rounded()"
      [pie]="pie()"
      [thickness]="thickness()"
      [loading]="loading()"
      [(hiddenSegments)]="hidden"
    />
  `,
})
class Host {
  readonly segments = signal<readonly WrDonutSegment[]>(SEGMENTS);
  readonly rounded = signal(true);
  readonly pie = signal(false);
  readonly thickness = signal(30);
  readonly loading = signal(false);
  readonly hidden = signal<readonly number[]>([]);
}

/** The arcs of a path: each one's radius and where it ends. */
function arcs(d: string): { radius: number; x: number; y: number }[] {
  return [...d.matchAll(/A ([\d.]+) [\d.]+ 0 [01] [01] (-?[\d.]+) (-?[\d.]+)/g)].map(([, radius, x, y]) => ({
    radius: Number(radius),
    x: Number(x),
    y: Number(y),
  }));
}

/** Degrees clockwise from twelve o'clock, 0 to 360. */
function degrees(x: number, y: number): number {
  return ((Math.atan2(x - 50, 50 - y) * 180) / Math.PI + 360) % 360;
}

describe('WrDonutChart rounded', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const chart = (): HTMLElement => root().querySelector<HTMLElement>('wr-donut-chart')!;
  const slices = (): SVGPathElement[] => [...root().querySelectorAll<SVGPathElement>('.wr-donut-chart__slice')];
  const paths = (): string[] => slices().map(slice => slice.getAttribute('d')!);
  const set = (change: (h: Host) => void): void => {
    change(host());
    fixture.detectChanges();
  };
  /** What the chart draws with straight ends, for the same inputs. */
  const straight = (): string[] => {
    set(h => h.rounded.set(false));
    const d = paths();
    set(h => h.rounded.set(true));
    return d;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('is off by default, and the ends are straight then', () => {
    const plain = TestBed.createComponent(WrDonutChart);
    plain.componentRef.setInput('segments', SEGMENTS);
    plain.detectChanges();
    const element = plain.nativeElement as HTMLElement;
    expect(element.classList.contains('wr-donut-chart--rounded')).toBe(false);
    const d = element.querySelector('.wr-donut-chart__slice')!.getAttribute('d')!;
    expect(d).toBe('M 50.00 0.00 A 50 50 0 0 1 100.00 50.00 L 85.00 50.00 A 35 35 0 0 0 50.00 15.00 Z');
    plain.destroy();
  });

  it('takes the attribute alone, and marks the host', () => {
    @Component({ imports: [WrDonutChart], template: `<wr-donut-chart rounded [segments]="segments" />` })
    class Bare {
      readonly segments = SEGMENTS;
    }
    const bare = TestBed.createComponent(Bare);
    bare.detectChanges();
    const element = (bare.nativeElement as HTMLElement).querySelector('wr-donut-chart')!;
    expect(element.classList.contains('wr-donut-chart--rounded')).toBe(true);
    expect(element.querySelector('.wr-donut-chart__slice')!.getAttribute('d')).not.toContain('L');
    bare.destroy();
  });

  it('closes each end of a slice with a half circle as wide as the ring', () => {
    expect(chart().classList.contains('wr-donut-chart--rounded')).toBe(true);
    for (const d of paths()) {
      expect(d).not.toContain('L');
      expect(arcs(d).map(arc => arc.radius)).toEqual([50, 7.5, 35, 7.5]);
    }
  });

  it('keeps both half circles inside the angle of the slice', () => {
    // A quarter from 0° to 90°, a half to 270°, a quarter to 360°.
    const EDGES = [
      [0, 90],
      [90, 270],
      [270, 360],
    ];
    paths().forEach((d, i) => {
      const [start, end] = EDGES[i];
      const [x, y] = d.slice(2).split(' ').map(Number);
      const [outerEnd, innerEnd, innerStart] = arcs(d);
      // The centre of each cap is its own reach inside the edge, so the cap touches it.
      expect(degrees(x, y)).toBeCloseTo(start + INSET, 1);
      expect(degrees(innerStart.x, innerStart.y)).toBeCloseTo(start + INSET, 1);
      expect(degrees(outerEnd.x, outerEnd.y)).toBeCloseTo(end - INSET, 1);
      expect(degrees(innerEnd.x, innerEnd.y)).toBeCloseTo(end - INSET, 1);
    });
  });

  it('leaves a slice shorter than the ring is thick its straight ends', () => {
    // 5% is 18°, under the 20.3° two caps need; 6% is 21.6°.
    set(h =>
      h.segments.set([
        { label: 'Thin', value: 5 },
        { label: 'Just', value: 6 },
        { label: 'Rest', value: 89 },
      ])
    );
    const [thin, just, rest] = paths();
    expect(thin).toContain('L');
    expect(thin).toBe(straight()[0]);
    expect(just).not.toContain('L');
    expect(rest).not.toContain('L');
  });

  it('takes the long way round for a slice past half the ring', () => {
    set(h =>
      h.segments.set([
        { label: 'Most', value: 80 },
        { label: 'Rest', value: 20 },
      ])
    );
    expect(paths()[0]).toMatch(/^M [\d.]+ [\d.]+ A 50 50 0 1 1 /);
    expect(paths()[1]).toMatch(/^M [\d.]+ [\d.]+ A 50 50 0 0 1 /);
  });

  it('changes nothing in a pie, or in a ring with no hole', () => {
    set(h => h.pie.set(true));
    expect(paths()).toEqual(straight());
    set(h => {
      h.pie.set(false);
      h.thickness.set(100);
    });
    expect(paths()).toEqual(straight());
    expect(paths()[0]).toContain('L');
  });

  it('keeps a single slice that takes the whole ring a ring', () => {
    set(h => h.segments.set([{ label: 'All', value: 7 }]));
    const [d] = paths();
    expect(d).toBe(straight()[0]);
    expect(arcs(d).map(arc => arc.radius)).toEqual([50, 50, 35, 35]);
    // So does the one slice left when the others are hidden.
    set(h => {
      h.segments.set(SEGMENTS);
      h.hidden.set([0, 2]);
    });
    expect(arcs(paths()[0]).map(arc => arc.radius)).toEqual([50, 50, 35, 35]);
  });

  it('keeps the track of a chart with nothing to draw a ring', () => {
    set(h => h.loading.set(true));
    const track = root().querySelector('.wr-donut-chart__track')!.getAttribute('d')!;
    expect(arcs(track).map(arc => arc.radius)).toEqual([50, 50, 35, 35]);
    set(h => {
      h.loading.set(false);
      h.segments.set([]);
    });
    expect(arcs(root().querySelector('.wr-donut-chart__track')!.getAttribute('d')!).map(arc => arc.radius)).toEqual([
      50, 50, 35, 35,
    ]);
  });

  it('keeps the gap, the hover and the tooltip on the rounded slice', () => {
    for (const slice of slices()) {
      expect(slice.getAttribute('vector-effect')).toBe('non-scaling-stroke');
      expect(slice.getAttribute('stroke-linejoin')).toBe('round');
    }
    expect(slices().map(slice => slice.getAttribute('data-wr-index'))).toEqual(['0', '1', '2']);

    slices()[1].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    fixture.detectChanges();
    expect(chart().classList).toContain('wr-chart--dim');
    expect(slices().map(slice => slice.classList.contains('wr-chart-mark--on'))).toEqual([false, true, false]);
    expect(document.querySelector('.wr-chart-tooltip__label')?.textContent.trim()).toBe('Search');

    chart().dispatchEvent(new MouseEvent('mouseleave'));
    fixture.detectChanges();
    // A legend row lights its slice the same way.
    root()
      .querySelectorAll('.wr-chart-legend__label')[2]
      .dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
    expect(slices().map(slice => slice.classList.contains('wr-chart-mark--on'))).toEqual([false, false, true]);
  });
});
