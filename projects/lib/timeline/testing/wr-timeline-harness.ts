/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate, parallel } from '@angular/cdk/testing';

import type { WrTimelineHarnessFilters, WrTimelineItemHarnessFilters } from './types';
import { WrTimelineItemHarness } from './wr-timeline-item-harness';

/**
 * Test harness for `<wr-timeline>`, the list of {@link WrTimelineItemHarness}.
 *
 * A timeline has no name of its own, so two on one page are told apart by an
 * item they hold: `WrTimelineHarness.with({ itemTitle: 'Shipped' })`.
 *
 * @example
 * ```ts
 * const history = await loader.getHarness(WrTimelineHarness);
 *
 * expect(await history.getItemTitles()).toEqual(['Ordered', 'Paid', 'Shipped']);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrTimelineHarness extends ComponentHarness {
  static hostSelector = 'wr-timeline';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrTimelineHarnessFilters = {}): HarnessPredicate<WrTimelineHarness> {
    return new HarnessPredicate(WrTimelineHarness, options).addOption(
      'itemTitle',
      options.itemTitle,
      async (harness, title) => (await harness.getItems({ title })).length > 0
    );
  }

  /** The items, in DOM order, optionally narrowed. */
  async getItems(filters: WrTimelineItemHarnessFilters = {}): Promise<WrTimelineItemHarness[]> {
    return this.locatorForAll(WrTimelineItemHarness.with(filters))();
  }

  /** The title of every item, in DOM order: `null` for an item with none. */
  async getItemTitles(): Promise<(string | null)[]> {
    const items = await this.getItems();
    return parallel(() => items.map(item => item.getTitle()));
  }

  /** Which way the line runs (`orientation`), from the `wr-timeline--horizontal` modifier. */
  async getOrientation(): Promise<'vertical' | 'horizontal'> {
    return (await (await this.host()).hasClass('wr-timeline--horizontal')) ? 'horizontal' : 'vertical';
  }
}
