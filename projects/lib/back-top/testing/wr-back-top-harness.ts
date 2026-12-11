/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrBackTopHarnessFilters } from './types';

/**
 * Test harness for `<wr-back-top>`.
 *
 * The button shows once `window.scrollY` passes the threshold, and a unit test
 * has no page to scroll: set `scrollY` and dispatch a `scroll` event on
 * `window` yourself. There is no "did it reach the top": the scroll is
 * `WrScroll`'s, and jsdom scrolls nothing. Spy on `WrScroll.toTop` to see the
 * request.
 *
 * @example
 * ```ts
 * Object.defineProperty(window, 'scrollY', { value: 800, configurable: true });
 * window.dispatchEvent(new Event('scroll'));
 *
 * const backTop = await loader.getHarness(WrBackTopHarness);
 * expect(await backTop.isVisible()).toBe(true);
 * await backTop.click();
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrBackTopHarness extends ComponentHarness {
  static hostSelector = 'wr-back-top';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrBackTopHarnessFilters = {}): HarnessPredicate<WrBackTopHarness> {
    return new HarnessPredicate(WrBackTopHarness, options).addOption(
      'visible',
      options.visible,
      async (harness, visible) => (await harness.isVisible()) === visible
    );
  }

  private readonly button = this.locatorFor('button.wr-back-top__button');

  /**
   * Whether the button is shown and in reach: the host carries
   * `wr-back-top--visible` and is not `inert`.
   *
   * Both, because the class only fades it in. `inert` is what keeps a hidden
   * button out of the tab order, and a button that is drawn while still inert
   * cannot be pressed.
   */
  async isVisible(): Promise<boolean> {
    const host = await this.host();
    return (await host.hasClass('wr-back-top--visible')) && (await host.getAttribute('inert')) === null;
  }

  /** The button's accessible name: `ariaLabel`, or the catalog's `backTop.label`. */
  async getLabel(): Promise<string | null> {
    return (await this.button()).getAttribute('aria-label');
  }

  /**
   * Click the button. Throws while it is hidden: jsdom would deliver the click
   * to an `inert` button that no user can reach.
   */
  async click(): Promise<void> {
    if (!(await this.isVisible())) {
      throw new Error(
        'WrBackTopHarness.click(): the button is hidden. Scroll the page past `visibilityThreshold` first.'
      );
    }
    await (await this.button()).click();
  }
}
