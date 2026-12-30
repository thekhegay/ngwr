/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrTableFilterItem } from './table-filter-item';

/** Payload emitted by `<wr-table>` when a column's filter changes. */
export interface WrTableFilterChange {
  readonly key: string;
  /** The ticked `filterItems`; empty for a `[wrTableColumnFilter]` column. */
  readonly items: readonly WrTableFilterItem[];
  /** The value of a `[wrTableColumnFilter]` column, `null` once cleared. */
  readonly value?: unknown;
}
