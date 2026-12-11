/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrBottomNavHarnessFilters, WrBottomNavItemHarnessFilters } from './types';
import { WrBottomNavItemHarness } from './wr-bottom-nav-item-harness';

/**
 * Test harness for `<wr-bottom-nav>`: the items on the bar, the More item, and
 * the rows of its sheet.
 *
 * The sheet is a `<wr-drawer>`, so it renders in the overlay container and not
 * under the bar. {@link getMoreItems} finds it by the id the More item publishes
 * in `aria-controls`.
 *
 * @example
 * ```ts
 * const loader = TestbedHarnessEnvironment.loader(fixture);
 * const nav = await loader.getHarness(WrBottomNavHarness);
 *
 * expect(await (await nav.getCurrentItem())?.getTitle()).toBe('Orders');
 * await nav.openMore();
 * await (await nav.getMoreItems({ title: 'Settings' }))[0].click();
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrBottomNavHarness extends ComponentHarness {
  static hostSelector = 'wr-bottom-nav';

  /** Build a predicate that narrows the query: pass it to `getHarness` / `getAllHarnesses`. */
  static with(options: WrBottomNavHarnessFilters = {}): HarnessPredicate<WrBottomNavHarness> {
    return new HarnessPredicate(WrBottomNavHarness, options).addOption('label', options.label, (harness, label) =>
      HarnessPredicate.stringMatches(harness.getLabel(), label)
    );
  }

  private readonly more = this.locatorForOptional('.wr-bottom-nav__item--more');

  /** The accessible name of the navigation landmark. */
  async getLabel(): Promise<string | null> {
    return (await this.host()).getAttribute('aria-label');
  }

  /** The items on the bar, in order, without the More item. */
  async getItems(filters: WrBottomNavItemHarnessFilters = {}): Promise<WrBottomNavItemHarness[]> {
    return this.locatorForAll(WrBottomNavItemHarness.with(filters))();
  }

  /** The bar item marked `aria-current="page"`, or `null`. */
  async getCurrentItem(): Promise<WrBottomNavItemHarness | null> {
    return (await this.getItems({ current: true }))[0] ?? null;
  }

  /** Whether the bar shows a More item. */
  async hasMore(): Promise<boolean> {
    return (await this.more()) !== null;
  }

  /** Whether the More sheet is open, from the More item's `aria-expanded`. */
  async isMoreOpen(): Promise<boolean> {
    return (await (await this.more())?.getAttribute('aria-expanded')) === 'true';
  }

  /** Whether the More item is painted as holding the current page. */
  async isMoreCurrent(): Promise<boolean> {
    return (await (await this.more())?.hasClass('wr-bottom-nav__item--current')) ?? false;
  }

  /** Opens the More sheet. Does nothing when it is open, throws when the bar has no More item. */
  async openMore(): Promise<void> {
    const more = await this.more();
    if (!more) throw new Error('WrBottomNavHarness: this bar has no More item.');
    if (!(await this.isMoreOpen())) await more.click();
  }

  /** The rows of the open More sheet, in order. Empty while the sheet is closed. */
  async getMoreItems(filters: WrBottomNavItemHarnessFilters = {}): Promise<WrBottomNavItemHarness[]> {
    const id = await (await this.more())?.getAttribute('aria-controls');
    if (!id) return [];
    const sheet = await this.documentRootLocatorFactory().harnessLoaderForOptional(`#${id}`);
    return sheet ? sheet.getAllHarnesses(WrBottomNavItemHarness.with(filters)) : [];
  }
}
