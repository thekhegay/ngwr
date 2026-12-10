/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrListHarnessFilters, WrListItemHarnessFilters } from './types';
import { WrListItemHarness } from './wr-list-item-harness';

/**
 * Test harness for `<wr-list>`, and above all for the listbox it becomes under
 * `selection`.
 *
 * Rows are picked with the keyboard, which is the path the list itself
 * handles: focus, then Enter. Everything the listbox says about itself is on
 * its inner `<ul>`, never on the host, so that is where this reads it.
 *
 * There is no `getValue()`: the list holds each row's `value` in memory and
 * writes none of them to the DOM. {@link getSelection} answers with the
 * selected rows' text; assert the bound model for the values.
 *
 * @example
 * ```ts
 * const folders = await loader.getHarness(WrListHarness.with({ label: 'Folder' }));
 *
 * await folders.select('Sent');
 * expect(await folders.getSelection()).toEqual(['Sent']);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrListHarness extends ComponentHarness {
  static hostSelector = 'wr-list';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrListHarnessFilters = {}): HarnessPredicate<WrListHarness> {
    return new HarnessPredicate(WrListHarness, options)
      .addOption('label', options.label, (harness, label) => HarnessPredicate.stringMatches(harness.getLabel(), label))
      .addOption(
        'selectable',
        options.selectable,
        async (harness, selectable) => (await harness.isSelectable()) === selectable
      );
  }

  private readonly items = this.locatorFor('ul.wr-list__items');

  /**
   * The list's accessible name: its `aria-label`, or the text `aria-labelledby`
   * points at, which is how a `<wr-form-field>` names a listbox, without the
   * `aria-hidden` required star. `null` for a list with neither.
   */
  async getLabel(): Promise<string | null> {
    const items = await this.items();
    const label = await items.getAttribute('aria-label');
    if (label) return label;

    const labelledBy = await items.getAttribute('aria-labelledby');
    if (!labelledBy) return null;

    const root = this.documentRootLocatorFactory();
    const texts: string[] = [];
    for (const id of labelledBy.split(/\s+/).filter(Boolean)) {
      const target = await root.locatorForOptional(`#${CSS.escape(id)}`)();
      if (target) texts.push(await target.text({ exclude: '[aria-hidden="true"]' }));
    }
    return texts.join(' ') || null;
  }

  /** Whether the list is a listbox the user picks rows from, from `role="listbox"`. */
  async isSelectable(): Promise<boolean> {
    return (await (await this.items()).getAttribute('role')) === 'listbox';
  }

  /** Whether the listbox keeps more than one row, from `aria-multiselectable`. */
  async isMultiple(): Promise<boolean> {
    return (await (await this.items()).getAttribute('aria-multiselectable')) === 'true';
  }

  /**
   * The list's rows, in DOM order.
   *
   * Every `<wr-list-item>` inside the host, the rows of a list nested in a row
   * included: the harness scopes no more tightly than the DOM does.
   */
  async getItems(filters: WrListItemHarnessFilters = {}): Promise<WrListItemHarness[]> {
    return this.locatorForAll(WrListItemHarness.with(filters))();
  }

  /** The text of every row, in DOM order. */
  async getItemTexts(): Promise<string[]> {
    const items = await this.getItems();
    return Promise.all(items.map(item => item.getText()));
  }

  /** Whether the row with this exact text is selected. Throws when there is no such row. */
  async isSelected(text: string): Promise<boolean> {
    return (await this.item(text, 'isSelected')).isSelected();
  }

  /**
   * Select the row with this exact text by keyboard, see
   * {@link WrListItemHarness.select}. Throws when there is no such row, or when
   * the row does not end up selected.
   */
  async select(text: string): Promise<void> {
    return (await this.item(text, 'select')).select();
  }

  /**
   * Take the row with this exact text out of a `multiple` selection, see
   * {@link WrListItemHarness.deselect}.
   */
  async deselect(text: string): Promise<void> {
    return (await this.item(text, 'deselect')).deselect();
  }

  /** The text of every selected row, in DOM order: one at most in a `single` list. */
  async getSelection(): Promise<string[]> {
    const selected = await this.getItems({ selected: true });
    return Promise.all(selected.map(item => item.getText()));
  }

  /** Whether the whole listbox is disabled, from `aria-disabled`. A plain list is never disabled. */
  async isDisabled(): Promise<boolean> {
    return (await (await this.items()).getAttribute('aria-disabled')) === 'true';
  }

  /** Whether the listbox refuses changes while its rows stay focusable, from `aria-readonly`. */
  async isReadonly(): Promise<boolean> {
    return (await (await this.items()).getAttribute('aria-readonly')) === 'true';
  }

  /** Whether the bound field reports an error, from `aria-invalid`. */
  async isInvalid(): Promise<boolean> {
    return (await (await this.items()).getAttribute('aria-invalid')) === 'true';
  }

  /**
   * Take focus off the list, which is what marks a bound field touched.
   * Resolves quietly when no row was focused.
   */
  async blur(): Promise<void> {
    for (const item of await this.getItems()) {
      if (await item.isFocused()) return item.blur();
    }
  }

  private async item(text: string, method: string): Promise<WrListItemHarness> {
    const [item] = await this.getItems({ text });
    if (!item) {
      throw new Error(
        `WrListHarness.${method}(): no row reads "${text}". This list holds: ${(await this.getItemTexts()).join(', ')}.`
      );
    }
    return item;
  }
}
