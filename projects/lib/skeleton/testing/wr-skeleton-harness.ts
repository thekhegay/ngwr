/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrSkeletonHarnessFilters } from './types';

/**
 * Test harness for `<wr-skeleton>`, the loading placeholder.
 *
 * Most specs need only whether one is there: `loader.hasHarness(WrSkeletonHarness)`
 * while the data loads, and `false` once it has, or `getAllHarnesses` for how
 * many rows stand in.
 *
 * There is no `isShimmering()`: the sweep is a CSS animation, which a unit test
 * does not run and `prefers-reduced-motion` can stop. {@link isAnimated} reads
 * what the component decided, the `animated` input.
 *
 * @example
 * ```ts
 * expect(await loader.hasHarness(WrSkeletonHarness)).toBe(true);
 *
 * request.flush(rows);
 * expect(await loader.hasHarness(WrSkeletonHarness)).toBe(false);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrSkeletonHarness extends ComponentHarness {
  static hostSelector = 'wr-skeleton';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrSkeletonHarnessFilters = {}): HarnessPredicate<WrSkeletonHarness> {
    return new HarnessPredicate(WrSkeletonHarness, options).addOption(
      'animated',
      options.animated,
      async (harness, animated) => (await harness.isAnimated()) === animated
    );
  }

  /**
   * Whether the shimmer is on: the `animated` input, read from the public
   * `wr-skeleton--animated` modifier. Not whether anything moves on screen.
   */
  async isAnimated(): Promise<boolean> {
    return (await this.host()).hasClass('wr-skeleton--animated');
  }

  /** How many text lines it draws: the `lines` input, `0` for the one block. */
  async getLineCount(): Promise<number> {
    return (await this.locatorForAll('.wr-skeleton__line')()).length;
  }

  /**
   * Whether the host announces itself as loading: `aria-busy="true"`, the only
   * thing a screen reader gets from a placeholder.
   */
  async isBusy(): Promise<boolean> {
    return (await (await this.host()).getAttribute('aria-busy')) === 'true';
  }
}
