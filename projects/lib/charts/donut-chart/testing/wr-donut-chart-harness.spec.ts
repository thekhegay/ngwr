import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrDonutChart, type WrDonutSegment } from 'ngwr/charts/donut-chart';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrDonutChartHarness } from './wr-donut-chart-harness';

const SEGMENTS: readonly WrDonutSegment[] = [
  { label: 'Direct', value: 30 },
  { label: 'Search', value: 50 },
  { label: 'Social', value: 20 },
];

@Component({
  imports: [WrDonutChart],
  template: `
    <wr-donut-chart
      [segments]="segments()"
      [showLegend]="showLegend()"
      [centerValue]="centerValue()"
      [centerLabel]="centerLabel()"
      [size]="size()"
      [toggleableLegend]="toggleable()"
      [pie]="pie()"
      [rounded]="rounded()"
      [dataTable]="dataTable()"
      [(hiddenSegments)]="hidden"
    />
  `,
})
class Host {
  readonly segments = signal<readonly WrDonutSegment[]>(SEGMENTS);
  readonly showLegend = signal(true);
  readonly centerValue = signal('');
  readonly centerLabel = signal('');
  readonly size = signal(200);
  readonly toggleable = signal(false);
  readonly hidden = signal<readonly number[]>([]);
  readonly pie = signal(false);
  readonly rounded = signal(false);
  readonly dataTable = signal(false);
}

/**
 * The slices are paths, so the legend is where the data is readable at all — which is also
 * why the chart's own name is asserted separately: it is what survives `showLegend: false`.
 * The name lives on the `<svg>`, not on the surface around it, because `role="img"` makes
 * everything under it presentational and the centre text has to stay out of that.
 */
describe('WrDonutChartHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  const chart = (): Promise<WrDonutChartHarness> => loader.getHarness(WrDonutChartHarness);

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('draws a wedge per segment and lists them in the legend', async () => {
    const harness = await chart();

    expect(await harness.getSliceCount()).toBe(3);
    expect(await harness.hasLegend()).toBe(true);
    expect(await harness.getLegend()).toEqual([
      { label: 'Direct', value: '30' },
      { label: 'Search', value: '50' },
      { label: 'Social', value: '20' },
    ]);
  });

  it('keeps its name when the legend is off, which is all that is left', async () => {
    fixture.componentInstance.showLegend.set(false);
    await fixture.whenStable();

    const harness = await chart();
    expect([await harness.hasLegend(), await harness.getLegend()]).toEqual([false, []]);
    expect(await harness.getAccessibleName()).toBe('Donut chart');
    expect(await harness.getSliceCount()).toBe(3);
  });

  it('reads the centre text only when there is some', async () => {
    const harness = await chart();
    expect([await harness.getCenterValue(), await harness.getCenterLabel()]).toEqual([null, null]);

    fixture.componentInstance.centerValue.set('100');
    fixture.componentInstance.centerLabel.set('total');
    await fixture.whenStable();

    expect([await harness.getCenterValue(), await harness.getCenterLabel()]).toEqual(['100', 'total']);
  });

  it('reads the diameter the component wrote', async () => {
    fixture.componentInstance.size.set(160);
    await fixture.whenStable();

    expect(await (await chart()).getSize()).toBe(160);
  });

  it('draws nothing for an empty dataset', async () => {
    fixture.componentInstance.segments.set([]);
    await fixture.whenStable();

    const harness = await chart();
    expect([await harness.getSliceCount(), await harness.hasLegend()]).toEqual([0, false]);
  });

  it('hands back its legend, and hides a slice through it', async () => {
    fixture.componentInstance.toggleable.set(true);
    await fixture.whenStable();

    const harness = await chart();
    const legend = await harness.getLegendHarness();
    expect((await legend.getItems()).map(({ label, value, swatch }) => [label, value, swatch])).toEqual([
      ['Direct', '30', 'dot'],
      ['Search', '50', 'dot'],
      ['Social', '20', 'dot'],
    ]);

    await legend.toggle(0);

    expect(await legend.getHidden()).toEqual([0]);
    expect(fixture.componentInstance.hidden()).toEqual([0]);
    expect(await harness.getSliceCount()).toBe(2);
    // The text the legend prints is unchanged: the hidden row keeps its value.
    expect(await harness.getLegend()).toEqual([
      { label: 'Direct', value: '30' },
      { label: 'Search', value: '50' },
      { label: 'Social', value: '20' },
    ]);
  });

  it('refuses to hand back a legend the chart does not draw', async () => {
    fixture.componentInstance.showLegend.set(false);
    await fixture.whenStable();

    await expect((await chart()).getLegendHarness()).rejects.toThrow(/draws no legend/);
  });

  it('says whether it is a pie, which prints no centre text', async () => {
    fixture.componentInstance.centerValue.set('100');
    fixture.componentInstance.centerLabel.set('total');
    await fixture.whenStable();

    const harness = await chart();
    expect(await harness.isPie()).toBe(false);

    fixture.componentInstance.pie.set(true);
    await fixture.whenStable();

    expect(await harness.isPie()).toBe(true);
    expect([await harness.getCenterValue(), await harness.getCenterLabel()]).toEqual([null, null]);
    expect(await harness.getAccessibleName()).toBe('Pie chart');
    expect(await harness.getSliceCount()).toBe(3);
  });

  it('reads whether the slices are asked to have round ends', async () => {
    const harness = await chart();
    expect(await harness.isRounded()).toBe(false);

    fixture.componentInstance.rounded.set(true);
    await fixture.whenStable();

    expect(await harness.isRounded()).toBe(true);
    expect(await harness.getSliceCount()).toBe(3);
  });

  it("counts a pie sliver's wedge once, and not its hover target", async () => {
    fixture.componentInstance.pie.set(true);
    fixture.componentInstance.segments.set([
      { label: 'Sliver', value: 1 },
      { label: 'Most', value: 74 },
      { label: 'Rest', value: 25 },
    ]);
    await fixture.whenStable();

    // The target is a path over the ring too, so a count of every path would say four.
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('.wr-donut-chart__surface path')).toHaveLength(4);
    expect(await (await chart()).getSliceCount()).toBe(3);
  });

  it('reads the data table, and refuses one that is not rendered', async () => {
    const harness = await chart();
    expect(await harness.hasDataTable()).toBe(false);
    await expect(harness.getTableRows()).rejects.toThrow(/`dataTable` is off/);
    await expect(harness.getTableColumns()).rejects.toThrow(/`dataTable` is off/);

    fixture.componentInstance.dataTable.set(true);
    expect(await harness.getTableColumns()).toEqual(['Value', 'Share']);
    expect(await harness.getTableRows()).toEqual([
      { header: 'Direct', cells: ['30', '30%'] },
      { header: 'Search', cells: ['50', '50%'] },
      { header: 'Social', cells: ['20', '20%'] },
    ]);

    // A hidden slice has no row, and the rest share the whole ring.
    fixture.componentInstance.hidden.set([1]);
    expect(await harness.getTableRows()).toEqual([
      { header: 'Direct', cells: ['30', '60%'] },
      { header: 'Social', cells: ['20', '40%'] },
    ]);
  });

  it('matches on the name and on a legend label', async () => {
    expect(await loader.getHarnessOrNull(WrDonutChartHarness.with({ sliceLabel: 'Search' }))).not.toBeNull();
    expect(await loader.getHarnessOrNull(WrDonutChartHarness.with({ sliceLabel: 'Email' }))).toBeNull();
    expect(await loader.getHarnessOrNull(WrDonutChartHarness.with({ ariaLabel: /chart/ }))).not.toBeNull();
  });
});
