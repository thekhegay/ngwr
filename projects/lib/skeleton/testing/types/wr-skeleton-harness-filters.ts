/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-skeleton>` a harness query matches. */
export interface WrSkeletonHarnessFilters extends BaseHarnessFilters {
  /** Match only placeholders with the shimmer on (`true`) or off (`false`): the `animated` input. */
  readonly animated?: boolean;
}
