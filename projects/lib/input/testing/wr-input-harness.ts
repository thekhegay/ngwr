/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrInputHarnessFilters } from './types';

/**
 * Test harness for `[wrInput]` — the directive form, on a real `<input>`,
 * `<textarea>` or `<select>`.
 *
 * On a `<select>`, `getValue` reads the DOM value and `setValue` picks the option
 * whose `value` attribute is the string given (`[ngValue]` writes a generated one).
 *
 *
 * There is no `<wr-input>` component to wrap: ngwr styles the native control in
 * place, which is why the value, the placeholder and the disabled state are all
 * read straight off the host. {@link setValue} dispatches `input` AND `change`,
 * because a signal-forms control listens to the first and classic `[(ngModel)]`
 * setups to the second — typing into only one of them makes a harness that works
 * in some consumers' specs and not others.
 *
 * @example
 * ```ts
 * const email = await loader.getHarness(WrInputHarness.with({ placeholder: 'Email' }));
 * await email.setValue('ada@example.test');
 * expect(await email.getValue()).toBe('ada@example.test');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrInputHarness extends ComponentHarness {
  static hostSelector = 'input[wrInput], textarea[wrInput], select[wrInput]';

  /** Build a predicate that narrows the query — pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrInputHarnessFilters = {}): HarnessPredicate<WrInputHarness> {
    return new HarnessPredicate(WrInputHarness, options)
      .addOption('value', options.value, (harness, value) => HarnessPredicate.stringMatches(harness.getValue(), value))
      .addOption('placeholder', options.placeholder, (harness, placeholder) =>
        HarnessPredicate.stringMatches(harness.getPlaceholder(), placeholder)
      )
      .addOption('disabled', options.disabled, async (harness, disabled) => (await harness.isDisabled()) === disabled);
  }

  async getValue(): Promise<string> {
    return (await this.host()).getProperty<string>('value');
  }

  /**
   * Type a value in, the way a user would as far as the framework can tell.
   *
   * `input` is the one that carries the value — a signal-forms control listens to
   * it, and so does Angular's `DefaultValueAccessor`, which is what `[(ngModel)]`
   * and a reactive form bind through (its listeners are `input`, `blur` and the
   * two composition events; `change` is NOT among them). `change` is dispatched
   * after it for the consumer's own `(change)` handler: a browser defers that
   * event to the commit — blur, or Enter — which a harness write never reaches, so
   * a spec binding it would otherwise never see it fire.
   */
  async setValue(value: string): Promise<void> {
    const host = await this.host();
    if ((await this.getTagName()) === 'select') {
      const options = await this.locatorForAll('option')();
      const values = await Promise.all(options.map(option => option.getProperty<string>('value')));
      const index = values.indexOf(value);
      if (index < 0) throw new Error(`WrInputHarness.setValue: no option has the value "${value}".`);
      // `selectOptions` sends `change` alone; Signal Forms and `valueInput` hear `input`.
      await host.selectOptions(index);
      await host.dispatchEvent('input');
      return;
    }
    await host.clear();
    await host.sendKeys(value);
    await host.dispatchEvent('change');
  }

  /** Clear the field, dispatching the same pair of events as {@link setValue}. Not for a `<select>`. */
  async clear(): Promise<void> {
    const host = await this.host();
    await host.clear();
    await host.dispatchEvent('change');
  }

  async getPlaceholder(): Promise<string> {
    // A `<select>` has none.
    return (await (await this.host()).getProperty<string | undefined>('placeholder')) ?? '';
  }

  async isDisabled(): Promise<boolean> {
    return (await this.host()).getProperty<boolean>('disabled');
  }

  async isReadonly(): Promise<boolean> {
    return (await (await this.host()).getProperty<boolean | undefined>('readOnly')) ?? false;
  }

  /** `input`, `textarea` or `select` — the directive styles all three. */
  async getTagName(): Promise<string> {
    return (await (await this.host()).getProperty<string>('tagName')).toLowerCase();
  }

  /**
   * Whether the field is marked invalid.
   *
   * `<wr-form-field>` sets `aria-invalid` when it has an error to describe, so
   * this answers what a screen reader is told rather than what the model thinks.
   */
  async isInvalid(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-invalid')) === 'true';
  }

  async focus(): Promise<void> {
    return (await this.host()).focus();
  }

  async blur(): Promise<void> {
    return (await this.host()).blur();
  }

  async isFocused(): Promise<boolean> {
    return (await this.host()).isFocused();
  }
}
