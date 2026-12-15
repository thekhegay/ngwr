/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrAction, WrKeyedAction } from 'ngwr/utils';

/**
 * What `[wrPopconfirm]` runs on Confirm under `confirmAction`: a `wrAction()`,
 * read by its `status()`, a `wrKeyedAction()`, run for `confirmKey` and read
 * by that run's own outcome (or by its `error` when a wrapper hides the run),
 * or a function that returns a promise, where a rejection is the failure.
 */
export type WrPopconfirmAction =
  | (() => Promise<unknown>)
  | Pick<WrAction<void, unknown>, 'run' | 'status'>
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- the key is the app's own type, handed back as given
  | Pick<WrKeyedAction<any, void, unknown>, 'run' | 'pending' | 'error'>;

/**
 * The text `[wrPopconfirm]` shows when `confirmAction` fails: a string, or a
 * function that gets what the action failed with and returns the text.
 */
export type WrPopconfirmError = string | ((error: unknown) => string | null | undefined);
