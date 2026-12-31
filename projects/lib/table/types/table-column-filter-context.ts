/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrSafeAny } from 'ngwr/utils';

/** What a `[wrTableColumnFilter]` template gets. */
export interface WrTableColumnFilterContext<V = WrSafeAny> {
  /** The value in force, `null` while the column is not filtered. */
  readonly $implicit: V | null;
  /** The same value, for `let-value="value"`. */
  readonly value: V | null;
  /** Sets the value. `null`, `undefined`, `''` and `[]` clear it. */
  readonly apply: (value: V | null | undefined) => void;
  /** Clears the value. */
  readonly reset: () => void;
}
