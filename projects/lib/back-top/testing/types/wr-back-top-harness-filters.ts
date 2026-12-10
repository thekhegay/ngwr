/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-back-top>` a harness query matches. */
export interface WrBackTopHarnessFilters extends BaseHarnessFilters {
  /** Match only shown (`true`) or only hidden (`false`) buttons. */
  readonly visible?: boolean;
}
