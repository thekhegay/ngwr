/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */


import { ComponentHarness, HarnessPredicate, type TestElement } from '@angular/cdk/testing';

import type { WrAnchorHarnessFilters } from './types';

/**
 * Test harness for `<wr-anchor>`, the in-page table of contents.
 *
 * The active link is read from `aria-current="location"`, which is what a
 * screen reader hears. A unit test has no layout, so the scroll spy sees every
 * target at the top of the page: drive the active link with {@link clickLink},
 * which pins the clicked link the way a click does in a browser, and stub
 * `getBoundingClientRect` on the targets in a spec about scrolling itself.
 *
 * @example
 * ```ts
 * const toc = await loader.getHarness(WrAnchorHarness);
 *
 * expect(await toc.getLinkLabels()).toEqual(['Introduction', 'Usage']);
 * await toc.clickLink('Usage');
 * expect(await toc.getActiveLabel()).toBe('Usage');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrAnchorHarness extends ComponentHarness {
  static hostSelector = 'wr-anchor';

  /** Build a predicate that narrows the query — pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrAnchorHarnessFilters = {}): HarnessPredicate<WrAnchorHarness> {
    return new HarnessPredicate(WrAnchorHarness, options).addOption('label', options.label, (harness, label) =>
      HarnessPredicate.stringMatches(harness.getLabel(), label)
    );
  }

  private readonly links = this.locatorForAll('a.wr-anchor__link');

  /** The navigation's accessible name, its `aria-label`. */
  async getLabel(): Promise<string | null> {
    return (await this.host()).getAttribute('aria-label');
  }

  /** The label of every link, nested ones included, in DOM order. */
  async getLinkLabels(): Promise<string[]> {
    const links = await this.links();
    return Promise.all(links.map(link => link.text()));
  }

  /** The label of the link marked `aria-current="location"`, or `null` while no section is active. */
  async getActiveLabel(): Promise<string | null> {
    for (const link of await this.links()) {
      if ((await link.getAttribute('aria-current')) === 'location') return link.text();
    }
    return null;
  }

  /** The id of the section the link with this label points at: the fragment of its `href`. */
  async getTargetId(label: string | RegExp): Promise<string> {
    const href = (await (await this.linkOrThrow(label, 'getTargetId')).getAttribute('href')) ?? '';
    return href.slice(href.indexOf('#') + 1);
  }

  /**
   * Click the first link with this label. The anchor scrolls to its section and
   * marks the link active. Throws when no link matches, naming the ones there are.
   */
  async clickLink(label: string | RegExp): Promise<void> {
    return (await this.linkOrThrow(label, 'clickLink')).click();
  }

  private async linkOrThrow(label: string | RegExp, method: string): Promise<TestElement> {
    const links = await this.links();
    for (const link of links) {
      if (await HarnessPredicate.stringMatches(link.text(), label)) return link;
    }
    throw new Error(
      `WrAnchorHarness.${method}(): no link matched ${String(label)}. This anchor offers: ` +
        `${(await Promise.all(links.map(link => link.text()))).join(', ')}.`
    );
  }
}
