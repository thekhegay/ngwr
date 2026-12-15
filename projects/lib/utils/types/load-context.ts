/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/**
 * The second argument of a loader a component calls: `[loader]` of `wr-select`,
 * `[loadChildren]` of `wr-tree`.
 *
 * `signal` is aborted when the component no longer wants the answer: a newer
 * call replaced this one, or the component was destroyed. It is never aborted
 * after the answer arrived. Hand it to `fetch` so the request stops too; an
 * Observable loader needs nothing, since it is unsubscribed at the same moment.
 * A rejection that follows the abort is dropped, not shown as a failed load.
 *
 * @example
 * ```ts
 * loader: WrSelectSearchLoader<City> = (query, { signal }) =>
 *   fetch(`/api/cities?q=${encodeURIComponent(query)}`, { signal }).then(r => r.json());
 * ```
 */
export interface WrLoadContext {
  readonly signal: AbortSignal;
}
