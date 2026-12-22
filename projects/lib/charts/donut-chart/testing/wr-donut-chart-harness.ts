/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import { WrChartLegendHarness } from 'ngwr/charts/chart-legend/testing';

import type { WrDonutChartHarnessFilters, WrDonutChartLegendEntry, WrDonutChartTableRow } from './types';

/**
 * One body row of the chart's data table, so its header and cells are read off the row
 * they sit in rather than matched up by position across the whole table.
 */
class TableRowHarness extends ComponentHarness {
  static hostSelector = '.wr-chart-table tbody tr';

  async read(): Promise<WrDonutChartTableRow> {
    const header = await this.locatorFor('th[scope="row"]')();
    const cells = await this.locatorForAll('td')();
    return { header: await header.text(), cells: await Promise.all(cells.map(cell => cell.text())) };
  }
}

/**
 * Test harness for `<wr-donut-chart>`.
 *
 * **The ring itself is unreadable, and that is by design.** The slices are SVG
 * paths inside a `role="img"` drawing: a screen reader is given that drawing's
 * `aria-label` and nothing else, and a spec cannot get a label or a value off a
 * path's `d`. {@link getLegend} is where the numbers are — which is also the
 * argument for keeping `showLegend` on, since with it off the only other text is
 * whatever {@link getCenterValue} and {@link getCenterLabel} were given, unless
 * `dataTable` is on: {@link getTableRows} then reads every slice shown, with its share.
 *
 * The name is read off the `<svg>` rather than off the surface that wraps it, and
 * the two are not interchangeable: `img` makes its whole subtree presentational, so
 * a name on the wrapper would take the centre text down with it.
 *
 * {@link getSliceCount} is therefore the one thing the ring answers: how many
 * wedges were drawn. Compare it with the legend's length to catch a slice that was
 * filtered out of one and not the other — apart from a slice hidden through
 * `hiddenSegments`, which keeps its legend row and draws no wedge by design;
 * {@link getLegendHarness} says which rows those are.
 *
 * @example
 * ```ts
 * const chart = await loader.getHarness(WrDonutChartHarness);
 *
 * expect(await chart.getSliceCount()).toBe(3);
 * expect(await chart.getLegend()).toEqual([
 *   { label: 'Direct', value: '48' },
 *   { label: 'Search', value: '32' },
 *   { label: 'Social', value: '20' },
 * ]);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrDonutChartHarness extends ComponentHarness {
  static hostSelector = 'wr-donut-chart';

  /** Build a predicate that narrows the query — pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrDonutChartHarnessFilters = {}): HarnessPredicate<WrDonutChartHarness> {
    return new HarnessPredicate(WrDonutChartHarness, options)
      .addOption('ariaLabel', options.ariaLabel, (harness, label) =>
        HarnessPredicate.stringMatches(harness.getAccessibleName(), label)
      )
      .addOption('sliceLabel', options.sliceLabel, async (harness, label) => {
        for (const entry of await harness.getLegend()) {
          if (await HarnessPredicate.stringMatches(entry.label, label)) return true;
        }
        return false;
      });
  }

  /** The name the ring announces — the whole chart's, since the slices announce nothing. */
  async getAccessibleName(): Promise<string | null> {
    return (await this.locatorFor('.wr-donut-chart__surface svg')()).getAttribute('aria-label');
  }

  /**
   * How many wedges were drawn. A hidden slice draws none, and nor does a chart that is
   * empty, loading or failed. The invisible hover target a sliver gets over the ring
   * (`.wr-donut-chart__hit`) and the track an empty ring keeps (`.wr-donut-chart__track`)
   * are not wedges and are not counted.
   */
  async getSliceCount(): Promise<number> {
    return (await this.locatorForAll('.wr-donut-chart__slice')()).length;
  }

  /**
   * Whether the slices are asked to have round ends (`rounded`), read off the
   * `wr-donut-chart--rounded` modifier. Not whether a slice is round: a path's `d` is not
   * read, for the reason given in the class note, and a pie or a slice shorter than the
   * ring is thick keeps straight ends under it.
   */
  async isRounded(): Promise<boolean> {
    return (await this.host()).hasClass('wr-donut-chart--rounded');
  }

  /**
   * Whether the chart is a pie (`pie`), read off its `wr-donut-chart--pie` modifier.
   * Not whether the slices reach the centre — a `thickness` of 0 does that too, and keeps
   * the centre text — since a path's `d` is not read, for the reason given in the class
   * note. A pie renders no centre text: {@link getCenterValue} and {@link getCenterLabel}
   * answer `null` for it whatever was bound.
   */
  async isPie(): Promise<boolean> {
    return (await this.host()).hasClass('wr-donut-chart--pie');
  }

  /**
   * Whether the legend is rendered: `showLegend` is not off, `legendPosition` is not
   * `none`, and there are two segments or more - or one, with `showLegend` set.
   */
  async hasLegend(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-donut-chart__legend')()) !== null;
  }

  /**
   * The legend as a {@link WrChartLegendHarness}: each row's key and its hidden state
   * and, with `toggleableLegend`, the toggles that show and hide a slice. Not the same
   * thing as {@link getLegend}, which reads the rows' text and stays as it was.
   *
   * Throws when the chart draws no legend (`showLegend` off, `legendPosition="none"`, no
   * segments, or a single one under `showLegend="auto"`) rather than answering with an
   * empty one: {@link hasLegend} is the question for that.
   */
  async getLegendHarness(): Promise<WrChartLegendHarness> {
    const legend = await this.locatorForOptional(WrChartLegendHarness)();
    if (!legend) {
      throw new Error(
        'WrDonutChartHarness.getLegendHarness(): the chart draws no legend — `showLegend` is off or there are no ' +
          'segments. Ask hasLegend() first.'
      );
    }
    return legend;
  }

  /** The legend rows in order — the only textual form the data has. Hidden slices included. */
  async getLegend(): Promise<WrDonutChartLegendEntry[]> {
    const labels = await this.locatorForAll('.wr-donut-chart__legend-label')();
    const values = await this.locatorForAll('.wr-donut-chart__legend-value')();

    return Promise.all(
      labels.map(async (label, index) => ({
        label: await label.text(),
        value: (await values[index]?.text()) ?? '',
      }))
    );
  }

  /** Whether the hidden data table is rendered (`dataTable`, while the chart draws its slices). */
  async hasDataTable(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-chart-table')()) !== null;
  }

  /**
   * The data table's column headings: the value's name and the share's.
   *
   * Throws when the chart renders no table (`dataTable` off, or a state in the slices'
   * place) rather than answering with no columns.
   */
  async getTableColumns(): Promise<string[]> {
    await this.assertDataTable('getTableColumns');
    const headings = await this.locatorForAll('.wr-chart-table thead th[scope="col"]')();
    return Promise.all(headings.map(heading => heading.text()));
  }

  /**
   * The data table's rows, one per slice shown, in the data's own order: its label, its
   * value and its share of the ring, as a screen reader walks them. A slice hidden
   * through `hiddenSegments` has no row, and one that draws nothing an empty share.
   *
   * Throws when the chart renders no table, for the reason {@link getTableColumns} gives.
   */
  async getTableRows(): Promise<WrDonutChartTableRow[]> {
    await this.assertDataTable('getTableRows');
    const rows = await this.locatorForAll(TableRowHarness)();
    return Promise.all(rows.map(row => row.read()));
  }

  /** The big number in the middle, or `null` when the chart has none — a pie never has. */
  async getCenterValue(): Promise<string | null> {
    const center = await this.locatorForOptional('.wr-donut-chart__center-value')();
    return center ? center.text() : null;
  }

  /** The caption under the centre value, or `null` — a pie never has one. */
  async getCenterLabel(): Promise<string | null> {
    const center = await this.locatorForOptional('.wr-donut-chart__center-label')();
    return center ? center.text() : null;
  }

  /**
   * The chart's outer size in pixels, read off the `style` ATTRIBUTE.
   *
   * NOT `getCssValue()`, which is `getComputedStyle()` — the same rule this
   * file's class note already states and this method alone broke. A computed
   * read answers from the LAID-OUT box, so it agrees with the inline value in
   * jsdom (which lays nothing out and echoes the declaration) and disagrees in a
   * browser, where sub-pixel rounding turns a declared 240 into 239.5. A harness
   * that answers differently in the two places it runs is worse than one that
   * refuses.
   */
  async getSize(): Promise<number> {
    const style = await (await this.locatorFor('.wr-donut-chart__surface')()).getAttribute('style');
    const match = /width:\s*([\d.]+)px/.exec(style ?? '');
    if (!match) {
      throw new Error(
        `WrDonutChartHarness.getSize(): no inline width on .wr-donut-chart__surface (style: "${style ?? ''}"). ` +
          'The component writes one unconditionally, so its absence is the bug rather than a zero.'
      );
    }
    return Number.parseFloat(match[1]);
  }

  private async assertDataTable(method: string): Promise<void> {
    if (!(await this.hasDataTable())) {
      throw new Error(
        `WrDonutChartHarness.${method}(): the chart renders no data table: \`dataTable\` is off, or there ` +
          'is nothing to tabulate. Ask hasDataTable() first.'
      );
    }
  }
}
