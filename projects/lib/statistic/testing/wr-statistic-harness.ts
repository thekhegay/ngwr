/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrStatisticHarnessFilters } from './types';

const DIRECTIONS = ['up', 'down', 'flat'] as const;

/**
 * Test harness for `<wr-statistic>`, the KPI card.
 *
 * A numeric `value` counts up to its figure by default, so right after a render
 * {@link getValueText} reads a number on its way there. Bind
 * `[animate]="false"` in the spec's host, or run it under
 * `prefers-reduced-motion`, to read the figure itself. There is no "is it
 * counting": the count runs on animation frames a unit test does not see.
 *
 * `<wr-statistic-countdown>` is another component and this harness does not
 * match it.
 *
 * @example
 * ```ts
 * const revenue = await loader.getHarness(WrStatisticHarness.with({ label: 'Revenue' }));
 *
 * expect(await revenue.getValueText()).toBe('9,512');
 * expect(await revenue.getDeltaDirection()).toBe('up');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrStatisticHarness extends ComponentHarness {
  static hostSelector = 'wr-statistic';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrStatisticHarnessFilters = {}): HarnessPredicate<WrStatisticHarness> {
    return new HarnessPredicate(WrStatisticHarness, options).addOption('label', options.label, (harness, label) =>
      HarnessPredicate.stringMatches(harness.getLabel(), label)
    );
  }

  private readonly delta = this.locatorForOptional('.wr-statistic__delta');

  /** The caption above the figure, or `null` when the card has none. */
  async getLabel(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-statistic__label')())?.text()) ?? null;
  }

  /**
   * The figure as drawn, formatted for the locale, without the prefix and the
   * suffix: `'9,512'`, or `'—'` for no value. See the class note on a value
   * that counts up.
   */
  async getValueText(): Promise<string> {
    return (await this.locatorFor('.wr-statistic__number')()).text();
  }

  /** The `prefix` before the figure, or `null`. */
  async getPrefix(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-statistic__prefix')())?.text()) ?? null;
  }

  /** The `suffix` after the figure, or `null`. */
  async getSuffix(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-statistic__suffix')())?.text()) ?? null;
  }

  /**
   * Which way the delta points, from its `wr-statistic__delta--<direction>`
   * modifier: `'flat'` for a delta of zero, `null` when the card shows no delta.
   */
  async getDeltaDirection(): Promise<'up' | 'down' | 'flat' | null> {
    const delta = await this.delta();
    if (!delta) return null;
    for (const direction of DIRECTIONS) {
      if (await delta.hasClass(`wr-statistic__delta--${direction}`)) return direction;
    }
    throw new Error('WrStatisticHarness.getDeltaDirection(): the delta carries no direction modifier.');
  }

  /**
   * Whether a toggle card is pressed. `false` for a static card too, whatever
   * `aria-pressed` the app set on it.
   */
  async isPressed(): Promise<boolean> {
    return (await this.host()).hasClass('wr-statistic--pressed');
  }

  /**
   * Whether a toggle card is `disabled`: marked `aria-disabled`, out of the tab
   * order and deaf to a click. `false` for a static card, which has no such state.
   */
  async isDisabled(): Promise<boolean> {
    return (await this.host()).hasClass('wr-statistic--disabled');
  }

  /** Clicks the card, which flips a toggle card. Throws on a static one, which a click does not change. */
  async toggle(): Promise<void> {
    const host = await this.host();
    if (!(await host.hasClass('wr-statistic--pressable'))) {
      throw new Error('WrStatisticHarness.toggle(): this card is not a toggle. Bind `pressed` to make it one.');
    }
    await host.click();
  }

  /** The delta as drawn, sign and unit included (`'+12.4%'`), or `null` when the card shows none. */
  async getDeltaText(): Promise<string | null> {
    return (await (await this.delta())?.text()) ?? null;
  }
}
