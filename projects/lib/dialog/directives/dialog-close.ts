/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, ElementRef, Renderer2, computed, effect, inject, input } from '@angular/core';

import { wrCheckStyles } from 'ngwr/utils';

import type { WrDialogRef } from '../dialog-ref';
import { WR_DIALOG_REF } from '../tokens';

/**
 * Closes the dialog when the host element is clicked.
 *
 * Optionally passes a `[wrDialogClose]` value as the close result. While the
 * dialog is held by `WrDialogRef.keepOpenWhile()` a click does nothing and the
 * host is marked `aria-disabled`.
 *
 * @example
 * ```html
 * <wr-btn wrDialogClose>Cancel</wr-btn>
 * <wr-btn color="primary" [wrDialogClose]="true">Confirm</wr-btn>
 * ```
 */
@Directive({
  selector: '[wrDialogClose]',
  host: {
    class: 'wr-dialog-close',
    '[class.wr-dialog-close--disabled]': 'held()',
    '(click)': 'onClick()',
  },
})
export class WrDialogClose<R = unknown> {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('dialog');

    // Written only while held and put back after, never bound: a host binding
    // would also write `null` at rest, over the `aria-disabled` a `<a wr-btn>`
    // sets for itself.
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const renderer = inject(Renderer2);
    effect(onCleanup => {
      if (!this.held()) return;
      const before = host.getAttribute('aria-disabled');
      renderer.setAttribute(host, 'aria-disabled', 'true');
      onCleanup(() =>
        before === null
          ? renderer.removeAttribute(host, 'aria-disabled')
          : renderer.setAttribute(host, 'aria-disabled', before)
      );
    });
  }

  /**
   * Value to pass to `close()`. When unset — or used as a bare attribute — the
   * dialog closes with `undefined`.
   */
  readonly result = input<R | undefined, R | undefined | ''>(undefined, {
    alias: 'wrDialogClose',
    // A bare `wrDialogClose` attribute arrives as the empty string; that means
    // "no result", not a result of `''`. Matches `wrDrawerClose`.
    transform: value => (value === '' ? undefined : value),
  });

  private readonly ref = inject<WrDialogRef<unknown, R>>(WR_DIALOG_REF, { optional: true });

  // `aria-disabled`, never `disabled`: the host may be a link or `<wr-btn>`,
  // and a native button's `disabled` belongs to the app's own binding.
  protected readonly held = computed(() => this.ref?.held() ?? false);

  protected onClick(): void {
    this.ref?.dismiss(this.result());
  }
}
