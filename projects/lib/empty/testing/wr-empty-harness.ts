/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate, type TestElement } from '@angular/cdk/testing';

import type { WrEmptyHarnessFilters } from './types';

const ACTIONS = '.wr-empty__actions :is(button, a, [role="button"])';

/**
 * Test harness for `<wr-empty>`, the empty-state placeholder.
 *
 * The actions are the consumer's own markup projected into `[wrEmptyActions]`,
 * so they are found by what makes them actions: a `<button>`, an `<a>` or a
 * `role="button"` element, which is what `<wr-btn>` is. There is no
 * `getIconName()`: the default glyph is an inline `<svg>` with no name, and a
 * registered icon is `WrIcon`'s to answer for.
 *
 * @example
 * ```ts
 * const empty = await loader.getHarness(WrEmptyHarness.with({ title: 'No results' }));
 *
 * expect(await empty.getActionLabels()).toEqual(['Reset filters']);
 * await empty.clickAction('Reset filters');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrEmptyHarness extends ComponentHarness {
  static hostSelector = 'wr-empty';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrEmptyHarnessFilters = {}): HarnessPredicate<WrEmptyHarness> {
    return new HarnessPredicate(WrEmptyHarness, options).addOption('title', options.title, (harness, title) =>
      HarnessPredicate.stringMatches(harness.getTitle(), title)
    );
  }

  /**
   * The headline as drawn: the `title` input, or with none the catalog's
   * `empty.noData`, `'No data'` in English.
   */
  async getTitle(): Promise<string> {
    return (await this.locatorFor('.wr-empty__title')()).text();
  }

  /**
   * The projected description, or `null` when nothing was projected. The
   * actions sit in their own slot and are not part of it.
   */
  async getDescription(): Promise<string | null> {
    return (await (await this.locatorFor('.wr-empty__description')()).text()) || null;
  }

  /** The text of every button and link in the `[wrEmptyActions]` slot, in DOM order. */
  async getActionLabels(): Promise<string[]> {
    const actions = await this.locatorForAll(ACTIONS)();
    return Promise.all(actions.map(action => action.text()));
  }

  /**
   * Click the action with this exact text. Throws when there is none, naming
   * the actions that exist.
   */
  async clickAction(text: string): Promise<void> {
    const actions = await this.locatorForAll(ACTIONS)();
    let match: TestElement | undefined;
    const labels: string[] = [];
    for (const action of actions) {
      const label = await action.text();
      labels.push(label);
      if (!match && label === text) match = action;
    }
    if (!match) {
      const have = labels.length ? `has: ${labels.join(', ')}` : 'has no actions';
      throw new Error(`WrEmptyHarness.clickAction(): no action reads "${text}". This empty state ${have}.`);
    }
    await match.click();
  }

  /** Whether an icon is drawn: the built-in glyph or a registered `iconName`. */
  async hasIcon(): Promise<boolean> {
    return (await this.locatorForOptional('.wr-empty__icon')()) !== null;
  }
}
