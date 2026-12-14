/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { Observable } from 'rxjs';

import type { WrLoadContext } from 'ngwr/utils';

/**
 * Behavior mode for `<wr-select>`. The component is the unified
 * combobox primitive — every shape (single, multi, type-to-search,
 * free-text-tags) is the same component with a different `mode`.
 *
 * - `'single'` — one value, no input field. The classic dropdown.
 * - `'multi'`  — array value, chips on the trigger, options toggle on click.
 * - `'search'` — type-ahead with sync filter or async loader (replaces
 *   the standalone `<wr-autocomplete>`).
 * - `'tag'`    — free-text + chips, with `separators` / `validate` /
 *   `allowDuplicates` (replaces `<wr-chips-input>`).
 */
export type WrSelectMode = 'single' | 'multi' | 'search' | 'tag';

/**
 * Tag-mode validator. Return `true` to accept the value, `false` to
 * silently reject (e.g. shape check, dedupe against a custom set).
 */
export type WrSelectTagValidator = (value: string, existing: readonly string[]) => boolean;

/**
 * Search-mode async loader. Receives the current query, returns matching
 * items as an array, Observable, or Promise. Cancellation: `switchMap`
 * inside `WrSelect` cancels in-flight calls when a new keystroke lands,
 * so stale responses can't clobber fresh ones. An Observable is unsubscribed;
 * a Promise cannot be, so the second argument carries an `AbortSignal` for
 * `fetch`, aborted when a newer query replaces the call or the select is
 * destroyed, and never after the answer arrived.
 */
export type WrSelectSearchLoader<T> = (
  query: string,
  context: WrLoadContext
) => Observable<readonly T[]> | Promise<readonly T[]> | readonly T[];

/** Control size for `<wr-select>` — shares the `--wr-control-*` contract. */
export type WrSelectSize = 'sm' | 'md' | 'lg';

/**
 * Side of the trigger the panel opens on. `'bottom'` drops below and flips
 * above when there is no room; `'top'` is the same the other way up.
 */
export type WrSelectPosition = 'bottom' | 'top';

export type { WrOptionLeadingPlacement, WrOptionLeadingContext } from './option-leading-context';
export type { WrSelectOptionRegistration } from './select-option-registration';
export type { WrSelectContext } from './select-context';
export type { WrSelectLoadErrorContext } from './load-error-context';
