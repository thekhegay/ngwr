/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrBottomNavItemHarnessFilters } from './types';

/**
 * Test harness for one destination of a `<wr-bottom-nav>`: an item on the bar
 * or a row of the More sheet. The More item itself is not one: open it through
 * {@link WrBottomNavHarness}.
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrBottomNavItemHarness extends ComponentHarness {
  static hostSelector = '.wr-bottom-nav__item:not(.wr-bottom-nav__item--more), .wr-bottom-nav__row';

  /** Build a predicate that narrows the query: pass it to `getHarness` / `getAllHarnesses`. */
  static with(options: WrBottomNavItemHarnessFilters = {}): HarnessPredicate<WrBottomNavItemHarness> {
    return new HarnessPredicate(WrBottomNavItemHarness, options)
      .addOption('title', options.title, (harness, title) => HarnessPredicate.stringMatches(harness.getTitle(), title))
      .addOption('current', options.current, async (harness, current) => (await harness.isCurrent()) === current);
  }

  /** The item's title, trimmed. */
  async getTitle(): Promise<string> {
    return (await this.locatorFor('.wr-bottom-nav__label, .wr-bottom-nav__row-title')()).text();
  }

  /** The count as the badge draws it (`'3'`, `'99+'`), or `null` with no badge on screen. */
  async getCount(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-badge__count')())?.text()) ?? null;
  }

  /** What a screen reader hears for the count (`'3 new orders'`), or `null`. */
  async getCountLabel(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-bottom-nav__sr')())?.text()) ?? null;
  }

  /** Whether the item is the current page, from its `aria-current`. */
  async isCurrent(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-current')) === 'page';
  }

  /** The `href` a link item renders, or `null` for a button. */
  async getHref(): Promise<string | null> {
    return (await this.host()).getAttribute('href');
  }

  /** Clicks the item. */
  async click(): Promise<void> {
    await (await this.host()).click();
  }
}
