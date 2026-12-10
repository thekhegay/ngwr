/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate, type TestElement } from '@angular/cdk/testing';

import type { WrResultType } from 'ngwr/result';

import type { WrResultHarnessFilters } from './types';

const TYPES: readonly WrResultType[] = ['success', 'warning', 'danger', 'info', 'empty'];
const ACTIONS = '.wr-result__extra :is(button, a, [role="button"])';

/**
 * Test harness for `<wr-result>`.
 *
 * The presets render a `<wr-result>` of their own, so this harness finds a
 * `<wr-result-404>`, `<wr-result-403>` or `<wr-result-500>` as well. The
 * actions are the consumer's markup projected with `wrResultExtra`, found as
 * what makes them actions: a `<button>`, an `<a>` or a `role="button"` element.
 * There is no reader for the illustration: it is an inline `<svg>` that differs
 * by path data alone, and {@link getType} already answers which one is drawn.
 *
 * @example
 * ```ts
 * const result = await loader.getHarness(WrResultHarness.with({ type: 'success' }));
 *
 * expect(await result.getTitle()).toBe('Submitted!');
 * await result.clickAction('Continue');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrResultHarness extends ComponentHarness {
  static hostSelector = 'wr-result';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrResultHarnessFilters = {}): HarnessPredicate<WrResultHarness> {
    return new HarnessPredicate(WrResultHarness, options)
      .addOption('title', options.title, (harness, title) => HarnessPredicate.stringMatches(harness.getTitle(), title))
      .addOption('type', options.type, async (harness, type) => (await harness.getType()) === type);
  }

  /**
   * The variant, from the host's `wr-result--<type>` modifier.
   *
   * Throws when the host carries none of them rather than answering `'info'`:
   * the component always writes one, so its absence is the bug.
   */
  async getType(): Promise<WrResultType> {
    const host = await this.host();
    for (const type of TYPES) {
      if (await host.hasClass(`wr-result--${type}`)) return type;
    }
    throw new Error('WrResultHarness.getType(): the host carries no wr-result--<type> modifier.');
  }

  /** The headline, or `null` when the result has none. */
  async getTitle(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-result__title')())?.text()) ?? null;
  }

  /** The line under the headline, or `null` when the result has none. */
  async getDescription(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-result__description')())?.text()) ?? null;
  }

  /** The text of every button and link projected with `wrResultExtra`, in DOM order. */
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
      throw new Error(`WrResultHarness.clickAction(): no action reads "${text}". This result ${have}.`);
    }
    await match.click();
  }
}
