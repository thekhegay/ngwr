/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { Location } from '@angular/common';

const pathOf = (url: string): string => url.split(/[?#]/, 1)[0];

/**
 * Calls `onLeave` when the URL changes: on every change, or under `'path'` only
 * when the path differs from the one this was called on, so a query or fragment
 * written by the panel itself keeps it open.
 *
 * `Location` notifies its listeners with a `forEach`, and unregistering splices
 * the array it is walking. Call the returned function a microtask late when the
 * call can come from inside `onLeave`.
 *
 * @internal Shared by the entry points; not a consumer API.
 * @param location The app's `Location`.
 * @param mode `true` for any URL change, `'path'` for a path change only.
 * @param onLeave Runs on each change that counts.
 * @returns Removes the listener.
 */
export function wrWatchNavigation(location: Location, mode: true | 'path', onLeave: () => void): () => void {
  const from = pathOf(location.path());
  return location.onUrlChange(() => {
    if (mode !== 'path' || pathOf(location.path()) !== from) onLeave();
  });
}
