/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrDropdownGroupHarnessFilters, WrDropdownItemHarnessFilters } from './types';
import { WrDropdownItemHarness } from './wr-dropdown-item-harness';

/**
 * Test harness for one `<wr-dropdown-group>` inside a dropdown menu.
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrDropdownGroupHarness extends ComponentHarness {
  static hostSelector = '.wr-dropdown-group';

  /** Build a predicate that narrows the query. */
  static with(options: WrDropdownGroupHarnessFilters = {}): HarnessPredicate<WrDropdownGroupHarness> {
    return new HarnessPredicate(WrDropdownGroupHarness, options).addOption('label', options.label, (harness, label) =>
      HarnessPredicate.stringMatches(harness.getLabel(), label)
    );
  }

  /** The group's heading, which is also its accessible name. */
  async getLabel(): Promise<string> {
    return (await this.locatorFor('.wr-dropdown-group__label')()).text();
  }

  /** The items of this group, in DOM order. */
  async getItems(filters: WrDropdownItemHarnessFilters = {}): Promise<WrDropdownItemHarness[]> {
    return this.locatorForAll(WrDropdownItemHarness.with(filters))();
  }

  /** The labels of this group's items, in DOM order. */
  async getItemTexts(): Promise<string[]> {
    const items = await this.getItems();
    return Promise.all(items.map(item => item.getText()));
  }
}
