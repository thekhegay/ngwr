/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import { WR_COLORS, type WrColor } from 'ngwr/theme';

import type { WrTagHarnessFilters } from './types';

/**
 * Test harness for `<wr-tag>`.
 *
 * There is no harness for `<wr-badge>` beside it: a badge is its text and a
 * class, which a spec reads off the element.
 *
 * @example
 * ```ts
 * const topic = await loader.getHarness(WrTagHarness.with({ text: 'Angular' }));
 *
 * expect(await topic.isClosable()).toBe(true);
 * await topic.remove();
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrTagHarness extends ComponentHarness {
  static hostSelector = 'wr-tag';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrTagHarnessFilters = {}): HarnessPredicate<WrTagHarness> {
    return new HarnessPredicate(WrTagHarness, options)
      .addOption('text', options.text, (harness, text) => HarnessPredicate.stringMatches(harness.getText(), text))
      .addOption('closable', options.closable, async (harness, closable) => (await harness.isClosable()) === closable)
      .addOption('selected', options.selected, async (harness, selected) => (await harness.isSelected()) === selected);
  }

  private readonly removeButton = this.locatorForOptional('button.wr-tag__remove');

  /** The label, without the icon, the spinner or the remove button. */
  async getText(): Promise<string> {
    return (await this.host()).text({ exclude: '.wr-tag__adornment, .wr-tag__remove' });
  }

  /**
   * The colour, from the host's `wr-tag--<color>` modifier, or `null` for a tag
   * bound `[color]="null"`.
   *
   * Checked against `WR_COLORS`: `wr-tag--*` also spells the size and the
   * style, so only the intent list can say which modifier is a colour.
   */
  async getColor(): Promise<WrColor | null> {
    const host = await this.host();
    for (const color of WR_COLORS) {
      if (await host.hasClass(`wr-tag--${color}`)) return color;
    }
    return null;
  }

  /** Whether the tag renders a remove button. */
  async isClosable(): Promise<boolean> {
    return (await this.removeButton()) !== null;
  }

  /** The remove button's accessible name, or `null` when there is no button. */
  async getRemoveLabel(): Promise<string | null> {
    return (await (await this.removeButton())?.getAttribute('aria-label')) ?? null;
  }

  /**
   * Click the remove button, which emits `(removed)`. The tag does not remove
   * itself, so it is still there unless the host dropped it. Throws on a tag
   * that is not `closable`.
   */
  async remove(): Promise<void> {
    const button = await this.removeButton();
    if (!button) {
      throw new Error('WrTagHarness.remove(): this tag has no remove button. It is not `closable`.');
    }
    await button.click();
  }

  /** Whether the tag shows its spinner, from the host's `wr-tag--loading` modifier. */
  async isLoading(): Promise<boolean> {
    return (await this.host()).hasClass('wr-tag--loading');
  }

  /**
   * Whether a toggle tag is pressed, from `aria-pressed`. `false` for a plain
   * tag too, which carries no `aria-pressed` at all.
   */
  async isSelected(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-pressed')) === 'true';
  }
}
