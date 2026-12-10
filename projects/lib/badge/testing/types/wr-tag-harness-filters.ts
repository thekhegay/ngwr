/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-tag>` a harness query matches. */
export interface WrTagHarnessFilters extends BaseHarnessFilters {
  /** Match the label: a string is an exact match, a RegExp is tested. */
  readonly text?: string | RegExp;
  /** Match only tags with (`true`) or without (`false`) a remove button. */
  readonly closable?: boolean;
  /** Match only pressed (`true`) or not pressed (`false`) tags; a plain tag is not pressed. */
  readonly selected?: boolean;
}
