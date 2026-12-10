/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrDialogConfirmOptions } from 'ngwr/dialog';

/**
 * What a routed component implements for `wrUnsavedChangesGuard()`: one member
 * that says whether leaving now would lose something. A `computed` satisfies it.
 *
 * The name carries the library's prefix because the guard reads it off a class
 * of the app, where `dirty` or `unsaved` may already mean something else.
 */
export interface WrUnsavedChanges {
  /** Whether the page holds changes that leaving would lose. */
  wrHasUnsavedChanges(): boolean;
}

/**
 * The question `wrUnsavedChangesGuard()` asks: the options of
 * `WrDialog.confirm()`, or a function returning them. The function runs in the
 * guard's injection context each time the question is asked, so it can
 * `inject()` the app's translations and answer in the current language.
 */
export type WrUnsavedChangesQuestion = WrDialogConfirmOptions | (() => WrDialogConfirmOptions);
