/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrTableHeaderCellHarnessFilters } from './types';

/**
 * Test harness for one column header of a `<wr-table>`.
 *
 * The selector deliberately skips the two LEAD headers — selection and expand —
 * which carry the same `.wr-table__th` class but hold a checkbox or nothing at
 * all. What is left lines up index-for-index with the data columns, so a header's
 * position is its column's position.
 *
 * Columns are addressed by their TITLE here and everywhere else in this harness
 * family, never by their `columns` key: the key never reaches the DOM. Only the
 * title does — in this header and in every cell's `data-label` — so it is the one
 * handle a spec and the rendered table share.
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrTableHeaderCellHarness extends ComponentHarness {
  static hostSelector = '.wr-table__th:not(.wr-table__th--select):not(.wr-table__th--expand)';

  /** Build a predicate that narrows the query. */
  static with(options: WrTableHeaderCellHarnessFilters = {}): HarnessPredicate<WrTableHeaderCellHarness> {
    return new HarnessPredicate(WrTableHeaderCellHarness, options)
      .addOption('text', options.text, (harness, text) => HarnessPredicate.stringMatches(harness.getText(), text))
      .addOption('sortable', options.sortable, async (harness, sortable) => (await harness.isSortable()) === sortable);
  }

  /** The column title, trimmed. The sort and filter controls are not part of it. */
  async getText(): Promise<string> {
    return (await this.locatorFor('.wr-table__title')()).text();
  }

  /**
   * The direction this column announces, exactly as `aria-sort` puts it — or
   * `null` when the column does not sort.
   *
   * `null` is not "unsorted": a sortable column with no direction announces
   * `'none'`, and only a plain column omits the attribute entirely. Claiming
   * sortability a column does not have is the bug that distinction prevents.
   *
   * Only the PRIMARY sort key announces a direction (ARIA puts `aria-sort` on one
   * header at a time), so a secondary key of a multi-column sort answers
   * `'none'` here while its arrow says otherwise. Read that one through
   * {@link getSortIndicator} and {@link getSortOrder}.
   */
  async getSortDirection(): Promise<'ascending' | 'descending' | 'none' | null> {
    const sort = await (await this.host()).getAttribute('aria-sort');
    return sort as 'ascending' | 'descending' | 'none' | null;
  }

  /**
   * The direction the header's indicator DRAWS — `'ascending'`, `'descending'`,
   * or `null` while the column is not sorted (or does not sort at all).
   *
   * The drawn half of the sort state, and the only half a secondary key has:
   * read from the indicator's own `--asc` / `--desc` modifier, so it answers for
   * every sorted column, where {@link getSortDirection} answers for the primary
   * one alone.
   */
  async getSortIndicator(): Promise<'ascending' | 'descending' | null> {
    const indicator = await this.locatorForOptional('wr-table-sort')();
    if (!indicator) return null;
    if (await indicator.hasClass('wr-table-sort--asc')) return 'ascending';
    if (await indicator.hasClass('wr-table-sort--desc')) return 'descending';
    return null;
  }

  /**
   * This column's 1-based place in the sort, or `null` when it does not sort by
   * anything right now.
   *
   * Read from the number drawn after the indicator while several columns sort.
   * A lone sorted column draws no number — a "1" would say nothing its arrow does
   * not — so it answers `1` from its indicator alone, and that is the one case
   * this method infers rather than reads.
   */
  async getSortOrder(): Promise<number | null> {
    const badge = await this.locatorForOptional('.wr-table__sort-order')();
    if (badge) return Number.parseInt(await badge.text(), 10);
    return (await this.getSortIndicator()) === null ? null : 1;
  }

  /** Whether the column offers sorting at all. */
  async isSortable(): Promise<boolean> {
    return (await this.getSortDirection()) !== null;
  }

  /**
   * Advance the sort one step — none → ascending → descending → none, the cycle a
   * click on the indicator drives.
   *
   * Throws on a column with no sort control rather than doing nothing: the quiet
   * version of this leaves a spec asserting an unchanged direction and passing.
   */
  async sort(): Promise<void> {
    const button = await this.locatorForOptional('.wr-table__sort-btn')();
    if (!button) {
      throw new Error(
        `WrTableHeaderCellHarness.sort(): the "${await this.getText()}" column has no sort control — ` +
          'its column definition needs `sortable: true`.'
      );
    }
    await button.click();
  }

  /**
   * Whether the column offers a filter: a NON-EMPTY `filterItems` in its
   * definition, or a `[wrTableColumnFilter]` template.
   */
  async isFilterable(): Promise<boolean> {
    return (await this.locatorForOptional('wr-table-filter')()) !== null;
  }

  /** Whether the column is filtered right now: a ticked item, or a value from its own filter. */
  async isFilterActive(): Promise<boolean> {
    const filter = await this.locatorForOptional('wr-table-filter')();
    return filter !== null && (await filter.hasClass('wr-table-filter--active'));
  }

  /**
   * Clicks the filter trigger, which opens the panel or closes an open one. The
   * panel is in the overlay container: read it through the document root loader.
   */
  async openFilter(): Promise<void> {
    const trigger = await this.locatorForOptional('.wr-table-filter__trigger')();
    if (!trigger) throw new Error(`WrTableHeaderCellHarness.openFilter(): "${await this.getText()}" has no filter.`);
    await trigger.click();
  }

  /** Which edge the column is frozen against, or `null` when it scrolls with the rest. */
  async getPin(): Promise<'left' | 'right' | null> {
    const host = await this.host();
    if (await host.hasClass('wr-table__th--pin-left')) return 'left';
    if (await host.hasClass('wr-table__th--pin-right')) return 'right';
    return null;
  }
}
