/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-page-header>` a harness query matches. */
export interface WrPageHeaderHarnessFilters extends BaseHarnessFilters {
  /** Match the title: a string is an exact match, a RegExp is tested. A header with no title matches nothing. */
  readonly title?: string | RegExp;
}
