/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrCheckboxGroupHarnessFilters, WrCheckboxHarnessFilters } from './types';
import { WrCheckboxHarness } from './wr-checkbox-harness';

/**
 * Test harness for `<wr-checkbox-group>`, the root of a two-part family with
 * {@link WrCheckboxHarness}.
 *
 * The group's value is an array the component never writes to the DOM, so the
 * harness reports what the page shows: which boxes are ticked, by label
 * ({@link getCheckedLabels}) or by the `checkboxValue` each box reflects
 * ({@link getCheckedValues}). A spec that needs the array itself asserts the
 * host's own model.
 *
 * @example
 * ```ts
 * const toppings = await loader.getHarness(WrCheckboxGroupHarness);
 *
 * await toppings.check({ label: 'Olives' });
 * await toppings.check({ checkboxValue: 'ham' });
 * expect(await toppings.getCheckedLabels()).toEqual(['Olives', 'Ham']);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrCheckboxGroupHarness extends ComponentHarness {
  static hostSelector = 'wr-checkbox-group';

  /** Build a predicate that narrows the query — pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrCheckboxGroupHarnessFilters = {}): HarnessPredicate<WrCheckboxGroupHarness> {
    return new HarnessPredicate(WrCheckboxGroupHarness, options).addOption(
      'disabled',
      options.disabled,
      async (harness, disabled) => (await harness.isDisabled()) === disabled
    );
  }

  /** The group's own boxes, in DOM order. A sibling group's boxes are not here. */
  async getCheckboxes(filters: WrCheckboxHarnessFilters = {}): Promise<WrCheckboxHarness[]> {
    return this.locatorForAll(WrCheckboxHarness.with(filters))();
  }

  /** The label of every box, in DOM order. */
  async getCheckboxLabels(): Promise<string[]> {
    const boxes = await this.getCheckboxes();
    return Promise.all(boxes.map(box => box.getLabel()));
  }

  /** The labels of the ticked boxes, in DOM order. */
  async getCheckedLabels(): Promise<string[]> {
    const boxes = await this.getCheckboxes({ checked: true });
    return Promise.all(boxes.map(box => box.getLabel()));
  }

  /**
   * The `checkboxValue` of each ticked box, in DOM order: the page's order, not
   * the order the group's array was built in. An identity that is not a
   * primitive has no attribute form and reads `null`, see
   * `WrCheckboxHarness.getCheckboxValue`.
   */
  async getCheckedValues(): Promise<(string | null)[]> {
    const boxes = await this.getCheckboxes({ checked: true });
    return Promise.all(boxes.map(box => box.getCheckboxValue()));
  }

  /**
   * Tick the first box matching the filters. Throws when nothing matches, and
   * when the box is still unticked afterwards: it is disabled, or the group is
   * disabled or read-only.
   */
  async check(filters: WrCheckboxHarnessFilters): Promise<void> {
    return this.set(filters, true, 'check');
  }

  /** Untick the first box matching the filters. Throws the way {@link check} does. */
  async uncheck(filters: WrCheckboxHarnessFilters): Promise<void> {
    return this.set(filters, false, 'uncheck');
  }

  /**
   * Whether the group refuses every box. Answered from the boxes: a `disabled`
   * group reaches the page only by disabling each native input.
   */
  async isDisabled(): Promise<boolean> {
    const boxes = await this.getCheckboxes();
    if (!boxes.length) {
      throw new Error(
        'WrCheckboxGroupHarness.isDisabled(): this group has no <wr-checkbox> children, and its disabled ' +
          'state reaches the DOM only through them.'
      );
    }
    for (const box of boxes) {
      if (!(await box.isDisabled())) return false;
    }
    return true;
  }

  /** Whether the group announces an error: `aria-invalid` inside a `<wr-form-field>` showing one. */
  async isInvalid(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-invalid')) === 'true';
  }

  private async set(filters: WrCheckboxHarnessFilters, checked: boolean, method: string): Promise<void> {
    const [box] = await this.getCheckboxes(filters);
    if (!box) {
      throw new Error(
        `WrCheckboxGroupHarness.${method}(): no checkbox matched ${JSON.stringify(filters)}. This group offers: ` +
          `${(await this.getCheckboxLabels()).join(', ')}.`
      );
    }

    if (checked) await box.check();
    else await box.uncheck();

    if ((await box.isChecked()) !== checked) {
      throw new Error(
        `WrCheckboxGroupHarness.${method}(): "${await box.getLabel()}" did not change after being clicked. ` +
          'Either that box carries `disabled`, or the group is `disabled` or `readonly`.'
      );
    }
  }
}
