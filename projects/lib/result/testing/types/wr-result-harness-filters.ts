/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

import type { WrResultType } from 'ngwr/result';

/** Narrows which `<wr-result>` a harness query matches. */
export interface WrResultHarnessFilters extends BaseHarnessFilters {
  /** Match the headline: a string is an exact match, a RegExp is tested. */
  readonly title?: string | RegExp;
  /** Match the variant. */
  readonly type?: WrResultType;
}
