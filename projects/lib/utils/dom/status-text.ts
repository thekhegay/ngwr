/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Signal, afterRenderEffect, computed, signal, untracked } from '@angular/core';

/** Long enough for a screen reader to have met the empty region before its text arrives. */
const SETTLE_MS = 100;

/**
 * The text of a `role="status"` box that stays in the DOM: `message`, once the
 * box is rendered. A region born together with its text is not read, so a box
 * that appears with something to say stays empty for a moment first. Empty on
 * the server.
 *
 * `box` answers with the status element, or `undefined` while there is none.
 *
 * @internal
 */
export function wrStatusText(box: Signal<unknown>, message: () => string): Signal<string> {
  const ready = signal(false);

  afterRenderEffect(onCleanup => {
    if (!box()) {
      ready.set(false);
      return;
    }
    if (!untracked(message)) {
      ready.set(true);
      return;
    }
    const timer = setTimeout(() => ready.set(true), SETTLE_MS);
    onCleanup(() => clearTimeout(timer));
  });

  return computed(() => (ready() ? message() : ''));
}
