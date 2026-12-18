/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ComponentHarness, HarnessPredicate } from '@angular/cdk/testing';

import type { WrTimelineColor } from 'ngwr/timeline';

import type { WrTimelineItemHarnessFilters } from './types';

const COLORS: readonly WrTimelineColor[] = ['primary', 'success', 'warning', 'danger', 'neutral'];

/**
 * Test harness for one `<wr-timeline-item>`: a time, a title and the projected
 * body. {@link WrTimelineHarness} is the list they sit in.
 *
 * The three texts are read from their own elements, so a time never leaks into
 * a title. `time` and `title` are optional inputs and the component renders
 * nothing for an empty one, which is why both answer `null` and not `''`.
 *
 * @example
 * ```ts
 * const shipped = await loader.getHarness(WrTimelineItemHarness.with({ title: 'Shipped' }));
 *
 * expect(await shipped.getTime()).toBe('12 May');
 * expect(await shipped.getText()).toContain('Tracking number');
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrTimelineItemHarness extends ComponentHarness {
  static hostSelector = 'wr-timeline-item';

  /** Build a predicate that narrows the query: pass to `getHarness` / `getAllHarnesses`. */
  static with(options: WrTimelineItemHarnessFilters = {}): HarnessPredicate<WrTimelineItemHarness> {
    return new HarnessPredicate(WrTimelineItemHarness, options)
      .addOption('title', options.title, (harness, title) => HarnessPredicate.stringMatches(harness.getTitle(), title))
      .addOption('text', options.text, (harness, text) => HarnessPredicate.stringMatches(harness.getText(), text));
  }

  /** The title, or `null` when the item has none. */
  async getTitle(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-timeline-item__title')())?.text()) ?? null;
  }

  /** The time as the app formatted it, or `null` when the item has none. */
  async getTime(): Promise<string | null> {
    return (await (await this.locatorForOptional('.wr-timeline-item__time')())?.text()) ?? null;
  }

  /** The projected body text, trimmed. Empty when nothing was projected. */
  async getText(): Promise<string> {
    return (await this.locatorFor('.wr-timeline-item__content')()).text();
  }

  /**
   * The dot's tint (`color`), from the `wr-timeline-item--<color>` modifier.
   * Throws when the host carries none of them: the component always writes one.
   */
  async getColor(): Promise<WrTimelineColor> {
    const host = await this.host();
    for (const color of COLORS) {
      if (await host.hasClass(`wr-timeline-item--${color}`)) return color;
    }
    throw new Error(
      'WrTimelineItemHarness.getColor(): the host carries no wr-timeline-item--<color> modifier. ' +
        'The component writes one for every item, so its absence is the bug.'
    );
  }
}
