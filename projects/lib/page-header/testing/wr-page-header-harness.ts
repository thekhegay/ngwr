/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate, type TestElement } from '@angular/cdk/testing';

import type { WrPageHeaderHarnessFilters } from './types';

const ACTIONS = '.wr-page-header__actions :is(button, a, [role="button"])';

/**
 * Test harness for `<wr-page-header>`: the title, the subtitle and the actions
 * beside them.
 *
 * The component has no button of its own. A Back, Save or Reload control is the
 * app's markup projected into `[wrPageHeaderActions]`, so it is found by what
 * makes it an action: a `<button>`, an `<a>` or a `role="button"` element,
 * which is what `<wr-btn>` is. The breadcrumbs, extra and filters slots hold
 * components with harnesses of their own.
 *
 * There is no `isSticky()` that says the header is pinned: that is layout, and
 * a unit test has none.
 *
 * @example
 * ```ts
 * const header = await loader.getHarness(WrPageHeaderHarness);
 *
 * expect(await header.getTitle()).toBe('Order 1042');
 * await header.clickAction('Back');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrPageHeaderHarness extends ComponentHarness {
  static hostSelector = 'wr-page-header';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrPageHeaderHarnessFilters = {}): HarnessPredicate<WrPageHeaderHarness> {
    return new HarnessPredicate(WrPageHeaderHarness, options).addOption('title', options.title, (harness, title) =>
      HarnessPredicate.stringMatches(harness.getTitle(), title)
    );
  }

  /** The `<h1>` text, or `null` when the header has no title. */
  async getTitle(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-page-header__title')())?.text()) ?? null;
  }

  /** The line under the title, or `null` when the header has none. */
  async getSubtitle(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-page-header__subtitle')())?.text()) ?? null;
  }

  /** The text of every button and link in the `[wrPageHeaderActions]` slot, in DOM order. */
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
      throw new Error(`WrPageHeaderHarness.clickAction(): no action reads "${text}". This header ${have}.`);
    }
    await match.click();
  }
}
