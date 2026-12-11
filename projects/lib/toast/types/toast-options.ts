/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrClassInput } from 'ngwr/utils';

import type { WrToastAction } from './toast-action';
import type { WrToastPosition } from './toast-position';
import type { WrToastType } from './toast-type';

/**
 * Per-toast options passed to {@link WrToast.show}. Any field
 * omitted falls back to the global {@link WrToastConfig}.
 */
export interface WrToastOptions {
  /** Visual type. @default 'info' */
  readonly type?: WrToastType;
  /** Heading shown at the top of the toast. */
  readonly title?: string;
  /** Body message. */
  readonly message: string;
  /**
   * Auto-dismiss after N ms. `0` disables auto-dismiss. Default from global config.
   * A `loading` toast ignores it until it is updated to another type.
   */
  readonly duration?: number;
  /**
   * A text button beside the message, such as "Undo". Pressing it closes the
   * toast and calls `run`. The countdown still runs, and holds while the pointer
   * or focus is on the toast: pass a longer `duration` when the action matters.
   */
  readonly action?: WrToastAction;
  /** Show a close (×) button. @default true */
  readonly closable?: boolean;
  /**
   * Corner this toast opens in. The whole stack shares one host, so this is
   * not per-toast: passing a different corner relocates the toasts already on
   * screen along with this one.
   */
  readonly position?: WrToastPosition;
  /**
   * Name of the `<wr-toast-outlet>` that renders this toast in the page, in a
   * stack of its own. Omitted, the toast goes to the global stack in the
   * overlay. A toast sent before its outlet is in the page waits for it, and
   * `position` is ignored: the outlet's own input places the stack.
   */
  readonly outlet?: string;
  /**
   * Names what the toast is about, so a repeat does not stack. While a toast
   * with the same `key` is in the same stack (the global one, or the same
   * `outlet`), `show()` adds nothing: it replaces the options of that toast as
   * `update()` would, starts its countdown again and returns its handle. What
   * the repeat leaves out goes back to its default. The key is free again once
   * the toast is gone. With `duration: 0` the toast stays until the user closes
   * it, so nothing repeats before that.
   */
  readonly key?: string;
  /** Override the progress bar visibility for this toast only. */
  readonly showProgress?: boolean;
  /** Override the copy button visibility for this toast only. */
  readonly showCopy?: boolean;
  /**
   * Extra CSS classes for this toast's own box.
   *
   * Not `panelClass`, and the difference is not cosmetic: the overlay pane holds
   * the whole STACK and outlives every toast in it, so a class put there would
   * land on the toasts already on screen and on the ones raised after. This goes
   * on the `<wr-toast>` element, which belongs to this call alone.
   */
  readonly class?: WrClassInput;
}

/**
 * What {@link WrToastRef.update} can change on a live toast: everything but the
 * stack it sits in and its `key`.
 */
export type WrToastUpdate = Partial<Omit<WrToastOptions, 'key' | 'outlet' | 'position'>>;

/** The three messages of {@link WrToast.promise}. */
export interface WrToastPromiseMessages<T> {
  /** Shown while the promise is pending. */
  readonly loading: string;
  /** Shown when it resolves: a string, or a function of the value. */
  readonly success: string | ((value: T) => string);
  /** Shown when it rejects: a string, or a function of the error. */
  readonly error: string | ((error: unknown) => string);
}
