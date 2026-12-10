/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-list>` a harness query matches. */
export interface WrListHarnessFilters extends BaseHarnessFilters {
  /** Match the list's accessible name: a string is an exact match, a RegExp is tested. */
  readonly label?: string | RegExp;
  /** Match only listboxes (`true`) or only plain lists (`false`). */
  readonly selectable?: boolean;
}

/** Narrows which `<wr-list-item>` a harness query matches. */
export interface WrListItemHarnessFilters extends BaseHarnessFilters {
  /** Match the row's own text: a string is an exact match, a RegExp is tested. */
  readonly text?: string | RegExp;
  /** Match only selected (`true`) or only unselected (`false`) rows. */
  readonly selected?: boolean;
  /** Match only disabled (`true`) or only enabled (`false`) rows. */
  readonly disabled?: boolean;
}
