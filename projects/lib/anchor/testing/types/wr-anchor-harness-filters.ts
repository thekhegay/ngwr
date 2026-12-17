/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */


import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-anchor>` a harness query matches. */
export interface WrAnchorHarnessFilters extends BaseHarnessFilters {
  /** Match the navigation's accessible name, its `aria-label`. A string is an exact match, a RegExp is tested. */
  readonly label?: string | RegExp;
}
