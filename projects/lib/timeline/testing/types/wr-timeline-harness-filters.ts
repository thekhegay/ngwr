/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-timeline>` a harness query matches. */
export interface WrTimelineHarnessFilters extends BaseHarnessFilters {
  /**
   * Match a timeline holding an item with this title, the readable way to tell
   * two timelines apart. A string is an exact match, a RegExp is tested.
   */
  readonly itemTitle?: string | RegExp;
}

/** Narrows which `<wr-timeline-item>` a harness query matches. */
export interface WrTimelineItemHarnessFilters extends BaseHarnessFilters {
  /** Match the item's title: a string is an exact match, a RegExp is tested. An item with no title matches nothing. */
  readonly title?: string | RegExp;
  /** Match the projected body text: a string is an exact match, a RegExp is tested. */
  readonly text?: string | RegExp;
}
