/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrLineChart, type WrLineSeries } from 'ngwr/charts/line-chart';
import { WrSparkline } from 'ngwr/charts/sparkline';
import type { WrChartLoadingMode } from 'ngwr/utils';
import { beforeEach, describe, expect, it } from 'vitest';

@Component({
  imports: [WrLineChart, WrSparkline],
  template: `
    <wr-line-chart
      ariaLabel="Latency"
      [series]="series()"
      [loading]="loading()"
      [error]="error()"
      [loadingMode]="mode()"
    />
    <wr-sparkline [data]="data()" [loading]="loading()" [loadingMode]="mode()" />
  `,
})
class Host {
  readonly series = signal<readonly WrLineSeries[]>([{ label: 'p95', data: [1, 4, 2] }]);
  readonly data = signal<readonly number[]>([1, 4, 2]);
  readonly loading = signal(false);
  readonly error = signal(false);
  readonly mode = signal<WrChartLoadingMode>('auto');
}

describe('charts under loadingMode', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  const set = async (change: (h: Host) => void): Promise<void> => {
    change(host);
    await fixture.whenStable();
  };
  const chart = (tag = 'wr-line-chart'): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector(tag)!;
  const lines = (): number => chart().querySelectorAll('.wr-line-chart__line').length;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await fixture.whenStable();
  });

  it('keeps drawn marks under a bar while refetching, and says nothing', async () => {
    await set(h => h.loading.set(true));

    for (const tag of ['wr-line-chart', 'wr-sparkline']) {
      expect(chart(tag).classList).toContain('wr-chart--refreshing');
      expect(chart(tag).getAttribute('aria-busy')).toBe('true');
      expect(chart(tag).querySelector('wr-chart-state')).toBeNull();
      expect(chart(tag).querySelector('[role="status"]')).toBeNull();
    }
    expect(lines()).toBe(1);

    await set(h => h.loading.set(false));

    expect(chart().classList).not.toContain('wr-chart--refreshing');
    expect(chart().hasAttribute('aria-busy')).toBe(false);
  });

  it('shows the message with nothing to draw yet', async () => {
    await set(h => {
      h.series.set([]);
      h.loading.set(true);
    });

    expect(chart().querySelector('.wr-chart-state--loading')).not.toBeNull();
    expect(chart().classList).not.toContain('wr-chart--refreshing');
    expect(chart().hasAttribute('aria-busy')).toBe(false);
  });

  it('keeps the marks through the refetch of a failed load, and shows the failure after it', async () => {
    await set(h => {
      h.error.set(true);
      h.loading.set(true);
    });
    expect(lines()).toBe(1);

    await set(h => h.loading.set(false));
    expect(chart().querySelector('.wr-chart-state--error')).not.toBeNull();
  });

  it('gives the marks way to the message under the default', async () => {
    await set(h => {
      h.mode.set('overlay');
      h.loading.set(true);
    });

    expect(lines()).toBe(0);
    expect(chart().querySelector('.wr-chart-state--loading')).not.toBeNull();
    expect(chart().classList).not.toContain('wr-chart--refreshing');
    expect(chart().hasAttribute('aria-busy')).toBe(false);
  });

  it('is an input of every chart that takes loading', () => {
    const root = join(process.cwd(), 'projects/lib/charts');
    const sources = readdirSync(root, { recursive: true, encoding: 'utf8' })
      .filter(file => file.endsWith('.ts') && !file.endsWith('.spec.ts') && !file.startsWith('core'))
      .map(file => readFileSync(join(root, file), 'utf8'))
      .filter(source => source.includes('useChartState({'));

    expect(sources.length).toBeGreaterThanOrEqual(16);
    for (const source of sources) expect(source).toContain('loadingMode: this.loadingMode,');
  });
});
