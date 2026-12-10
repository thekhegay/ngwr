/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-bottom-nav>` a harness query matches. */
export interface WrBottomNavHarnessFilters extends BaseHarnessFilters {
  /** Match the landmark's accessible name: a string is an exact match, a RegExp is tested. */
  readonly label?: string | RegExp;
}

/** Narrows which item of the bar, or row of the More sheet, a harness query matches. */
export interface WrBottomNavItemHarnessFilters extends BaseHarnessFilters {
  /** Match the item's title: a string is an exact match, a RegExp is tested. */
  readonly title?: string | RegExp;
  /** Match only the current page (`true`) or only the other items (`false`). */
  readonly current?: boolean;
}
