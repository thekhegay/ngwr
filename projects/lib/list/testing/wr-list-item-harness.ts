/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate, TestKey } from '@angular/cdk/testing';

import type { WrListItemHarnessFilters } from './types';

/**
 * Test harness for one `<wr-list-item>`.
 *
 * Selection only means something inside a `<wr-list selection>`, where the row
 * is a `role="option"`. In a plain list {@link isSelected} is `false` and
 * {@link select} throws.
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrListItemHarness extends ComponentHarness {
  static hostSelector = 'wr-list-item';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrListItemHarnessFilters = {}): HarnessPredicate<WrListItemHarness> {
    return new HarnessPredicate(WrListItemHarness, options)
      .addOption('text', options.text, (harness, text) => HarnessPredicate.stringMatches(harness.getText(), text))
      .addOption('selected', options.selected, async (harness, selected) => (await harness.isSelected()) === selected)
      .addOption('disabled', options.disabled, async (harness, disabled) => (await harness.isDisabled()) === disabled);
  }

  /** The row's own text: the default slot, without the leading and trailing ones. */
  async getText(): Promise<string> {
    return (await this.locatorFor('.wr-list__body')()).text();
  }

  /** Whether the row's content wraps, by its own `wrap` or its list's. */
  async isWrapping(): Promise<boolean> {
    return (await this.host()).hasClass('wr-list__item--wrap');
  }

  /** Whether the row is an option of a selectable list, from `role="option"`. */
  async isOption(): Promise<boolean> {
    return (await (await this.host()).getAttribute('role')) === 'option';
  }

  /** Whether the row is selected, from `aria-selected`. `false` in a plain list, which has no selection. */
  async isSelected(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-selected')) === 'true';
  }

  /** Whether the row is disabled, by its own input or by its list, from `aria-disabled`. */
  async isDisabled(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-disabled')) === 'true';
  }

  /**
   * Select the row the way a keyboard does: focus it and press Enter. A row
   * that is already selected is left alone, since Enter on it would toggle it
   * off in a `multiple` list.
   *
   * Throws when the row is still not selected afterwards: it is disabled, its
   * list is disabled or `readonly`, or the list is not selectable at all.
   */
  async select(): Promise<void> {
    if (await this.isSelected()) return;
    await this.pressEnter();
    if (!(await this.isSelected())) {
      throw new Error(
        `WrListItemHarness.select(): "${await this.getText()}" did not become selected. The row or its list is ` +
          'disabled, the list is `readonly`, or it has no `selection` mode.'
      );
    }
  }

  /**
   * Take the row out of a `multiple` selection: focus it and press Enter. A
   * row that is not selected is left alone.
   *
   * Throws when the row is still selected afterwards: a `single` list has no
   * way to clear its row, and a disabled or `readonly` one refuses the change.
   */
  async deselect(): Promise<void> {
    if (!(await this.isSelected())) return;
    await this.pressEnter();
    if (await this.isSelected()) {
      throw new Error(
        `WrListItemHarness.deselect(): "${await this.getText()}" is still selected. Only a \`multiple\` list that ` +
          'is neither disabled nor `readonly` lets a row go.'
      );
    }
  }

  /** Focus the row. */
  async focus(): Promise<void> {
    return (await this.host()).focus();
  }

  /** Blur the row. */
  async blur(): Promise<void> {
    return (await this.host()).blur();
  }

  /** Whether the row has focus. */
  async isFocused(): Promise<boolean> {
    return (await this.host()).isFocused();
  }

  private async pressEnter(): Promise<void> {
    const host = await this.host();
    await host.focus();
    await host.sendKeys(TestKey.ENTER);
  }
}
