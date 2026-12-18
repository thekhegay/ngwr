/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * The rows a `wr-virtual-scroll` holds in the DOM, as `(rangeChange)` and
 * `(nearEnd)` carry it. The range is the rendered one, so it includes the
 * buffer around what shows.
 */
interface WrVirtualScrollRange {
  /** Index of the first rendered item. */
  readonly start: number;
  /** Index after the last rendered item. */
  readonly end: number;
  /** `items().length` at that moment. */
  readonly total: number;
}

export type { WrVirtualScrollRange };
