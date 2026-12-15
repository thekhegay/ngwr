import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSparkline } from './sparkline';
import { WrSparklineHarness } from './testing';

@Component({
  imports: [WrSparkline],
  template: `
    <wr-sparkline
      width="6rem"
      height="1.5rem"
      dataTable
      [data]="data()"
      [ariaLabel]="ariaLabel()"
      [loading]="loading()"
      [error]="error()"
      [emptyLabel]="emptyLabel()"
      [loadingLabel]="loadingLabel()"
      [errorLabel]="errorLabel()"
    />
  `,
})
class Host {
  readonly data = signal<readonly number[]>([1, 5, 3, 9]);
  readonly ariaLabel = signal<string | null>('Revenue');
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly emptyLabel = signal<string | null>(null);
  readonly loadingLabel = signal<string | null>(null);
  readonly errorLabel = signal<string | null>(null);
}

/**
 * The states every other chart has, at a size with no room for their words: a mark over
 * the drawing, and the state in the name of a named sparkline.
 */
describe('WrSparkline loading, error and empty', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const svg = (): SVGSVGElement => root().querySelector<SVGSVGElement>('svg')!;
  const state = (): HTMLElement | null => root().querySelector<HTMLElement>('.wr-chart-state');
  const drawn = (): number => root().querySelectorAll('.wr-sparkline__line, .wr-sparkline__tip').length;
  const set = (change: (host: Host) => void): void => {
    change(host());
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('draws its line and no state while it has data', () => {
    expect(state()).toBeNull();
    expect(drawn()).toBe(2);
    expect(svg().getAttribute('aria-label')).toBe('Revenue');
  });

  it('gives way to a spinner while loading, and says so in its name', () => {
    set(h => h.loading.set(true));

    expect(drawn()).toBe(0);
    expect(state()!.classList).toContain('wr-chart-state--loading');
    expect(state()!.classList).toContain('wr-chart-state--compact');
    expect(state()!.querySelector('.wr-chart-state__spinner')).not.toBeNull();
    expect(svg().getAttribute('role')).toBe('img');
    expect(svg().getAttribute('aria-label')).toBe('Revenue: Loading…');
  });

  it('shows a failed load, which loading wins over', () => {
    set(h => h.error.set(true));
    expect(state()!.classList).toContain('wr-chart-state--error');
    expect(svg().getAttribute('aria-label')).toBe('Revenue: Could not load');

    set(h => h.loading.set(true));
    expect(state()!.classList).toContain('wr-chart-state--loading');
  });

  it('shows the empty state with nothing to draw, a value that is not a number included', () => {
    set(h => h.data.set([]));
    expect(state()!.classList).toContain('wr-chart-state--empty');
    expect(svg().getAttribute('aria-label')).toBe('Revenue: No data');

    set(h => h.data.set([Number.NaN]));
    expect(state()!.classList).toContain('wr-chart-state--empty');
  });

  it('takes each message from its own label input', () => {
    set(h => {
      h.emptyLabel.set('No sales');
      h.loadingLabel.set('Fetching');
      h.errorLabel.set('Sales are unavailable');
      h.data.set([]);
    });
    expect(svg().getAttribute('aria-label')).toBe('Revenue: No sales');

    set(h => h.error.set(true));
    expect(svg().getAttribute('aria-label')).toBe('Revenue: Sales are unavailable');

    set(h => h.loading.set(true));
    expect(svg().getAttribute('aria-label')).toBe('Revenue: Fetching');
  });

  it('keeps the mark out of the accessibility tree, and an unnamed sparkline hidden whole', () => {
    set(h => h.loading.set(true));
    expect(state()!.getAttribute('aria-hidden')).toBe('true');

    set(h => h.ariaLabel.set(null));
    expect(svg().getAttribute('aria-hidden')).toBe('true');
    expect(svg().hasAttribute('aria-label')).toBe(false);
    expect(state()!.getAttribute('aria-hidden')).toBe('true');
  });

  it('lays the mark over the drawing, at the size of the drawing', () => {
    set(h => h.loading.set(true));

    expect(state()!.style.width).toBe('6rem');
    expect(state()!.style.height).toBe('1.5rem');
  });

  it('renders no data table while loading or failed, and keeps it with nothing to draw', () => {
    expect(root().querySelector('.wr-chart-table')).not.toBeNull();

    set(h => h.error.set(true));
    expect(root().querySelector('.wr-chart-table')).toBeNull();

    set(h => h.error.set(false));
    set(h => h.loading.set(true));
    expect(root().querySelector('.wr-chart-table')).toBeNull();

    set(h => h.loading.set(false));
    set(h => h.data.set([]));
    expect(root().querySelector('.wr-chart-table')).not.toBeNull();
  });

  it('answers no pointer under a state', () => {
    set(h => h.loading.set(true));
    svg().dispatchEvent(new MouseEvent('mousemove', { clientX: 10, clientY: 10, bubbles: true }));
    fixture.detectChanges();

    expect(root().querySelector('.wr-sparkline__marker')).toBeNull();
  });

  it('reports the state through the harness', async () => {
    const harness = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSparklineHarness);
    expect(await harness.getStateLabel()).toBeNull();

    set(h => h.loading.set(true));
    expect(await harness.getStateLabel()).toBe('Loading…');
    expect(await harness.getAccessibleName()).toBe('Revenue: Loading…');
    expect(await harness.hasLine()).toBe(false);
  });
});
