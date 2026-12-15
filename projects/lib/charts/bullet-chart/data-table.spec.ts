import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, describe, expect, it } from 'vitest';

import { WrBulletChart } from './bullet-chart';
import { WrBulletChartHarness } from './testing';

@Component({
  imports: [WrBulletChart],
  template: `
    <wr-bullet-chart
      [label]="label()"
      [value]="value()"
      [target]="target()"
      [ranges]="ranges()"
      [dataTable]="dataTable()"
      [loading]="loading()"
      [valueFormat]="valueFormat()"
    />
  `,
})
class Host {
  readonly label = signal<string | null>('Revenue');
  readonly value = signal<number | null>(270);
  readonly target = signal<number | null>(250);
  readonly ranges = signal<readonly number[]>([150, 225, 300]);
  readonly dataTable = signal(true);
  readonly loading = signal(false);
  readonly valueFormat = signal<((value: number) => string) | null>(null);
}

/**
 * The drawing's name says the value and the target. The bands have no names, so the
 * table is where a screen reader finds their limits.
 */
describe('WrBulletChart data table', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const mount = (providers: Parameters<typeof TestBed.configureTestingModule>[0] = {}): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule(providers);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const text = (selector: string): string[] =>
    [...root().querySelectorAll(selector)].map(el => (el.textContent ?? '').trim());
  const rows = (): string[][] =>
    [...root().querySelectorAll('.wr-chart-table tbody tr')].map(row =>
      [...row.querySelectorAll('th, td')].map(cell => (cell.textContent ?? '').trim())
    );
  const set = (change: (host: Host) => void): void => {
    change(fixture.componentInstance);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('renders no table unless asked', () => {
    mount();
    set(h => h.dataTable.set(false));

    expect(root().querySelector('.wr-chart-table')).toBeNull();
  });

  it('lists the value, the target and each band with its limits', () => {
    mount();

    expect(text('.wr-chart-table caption')).toEqual(['Revenue: 270 of target 250']);
    expect(text('.wr-chart-table thead th[scope="col"]')).toEqual(['Revenue']);
    expect(rows()).toEqual([
      ['Value', '270'],
      ['Target', '250'],
      ['Range 1', '0 – 150'],
      ['Range 2', '150 – 225'],
      ['Range 3', '225 – 300'],
    ]);
    expect(text('.wr-chart-table tbody th[scope="row"]')).toHaveLength(5);
  });

  it('sits beside the drawing, never inside its image', () => {
    mount();

    expect(root().querySelector('[role="img"] .wr-chart-table')).toBeNull();
    expect(root().querySelector('wr-bullet-chart > .wr-chart-table')).not.toBeNull();
  });

  it('leaves out the row of a missing value or target', () => {
    mount();
    set(h => h.value.set(null));
    expect(rows().map(row => row[0])).toEqual(['Target', 'Range 1', 'Range 2', 'Range 3']);

    set(h => {
      h.value.set(270);
      h.target.set(null);
    });
    expect(rows().map(row => row[0])).toEqual(['Value', 'Range 1', 'Range 2', 'Range 3']);
  });

  it('sorts the limits, and starts the first band where the scale starts', () => {
    mount();
    set(h => {
      h.value.set(-20);
      h.ranges.set([40, 0, 40]);
    });

    expect(rows().slice(2)).toEqual([
      ['Range 1', '-20 – 0'],
      ['Range 2', '0 – 40'],
    ]);
  });

  it('has only the two figures with no ranges', () => {
    mount();
    set(h => h.ranges.set([]));

    expect(rows()).toEqual([
      ['Value', '270'],
      ['Target', '250'],
    ]);
  });

  it('writes every number through valueFormat', () => {
    mount();
    set(h => h.valueFormat.set(value => `${value}k`));

    expect(rows()[0]).toEqual(['Value', '270k']);
    expect(rows()[2]).toEqual(['Range 1', '0k – 150k']);
  });

  it('heads the column with the catalog name of an unlabelled chart', () => {
    mount();
    set(h => h.label.set(null));

    expect(text('.wr-chart-table thead th[scope="col"]')).toEqual(['Bullet chart']);
  });

  it('gives way to a state, as the marks do', () => {
    mount();
    set(h => h.loading.set(true));
    expect(root().querySelector('.wr-chart-table')).toBeNull();

    set(h => {
      h.loading.set(false);
      h.value.set(null);
      h.target.set(null);
    });
    expect(root().querySelector('.wr-chart-table')).toBeNull();
  });

  it('takes its words from the catalog', async () => {
    mount({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    await fixture.whenStable();
    fixture.detectChanges();

    expect(rows().map(row => row[0])).toEqual(['Значение', 'Цель', 'Диапазон 1', 'Диапазон 2', 'Диапазон 3']);
  });

  it('is read through the harness', async () => {
    mount();
    const chart = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrBulletChartHarness);

    expect(await chart.hasDataTable()).toBe(true);
    expect((await chart.getTableRows())[2]).toEqual({ header: 'Range 1', cells: ['0 – 150'] });

    set(h => h.dataTable.set(false));
    expect(await chart.hasDataTable()).toBe(false);
    await expect(chart.getTableRows()).rejects.toThrow(/no data table/);
  });
});
