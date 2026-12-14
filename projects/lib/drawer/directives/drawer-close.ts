/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, ElementRef, Renderer2, computed, effect, inject, input } from '@angular/core';

import { wrCheckStyles } from 'ngwr/utils';

import { WrDrawer } from '../drawer';
import type { WrDrawerRef } from '../drawer-ref';
import { WR_DRAWER_REF } from '../tokens';

/**
 * Closes the parent drawer on click. Attach to any clickable element.
 *
 * Works for both drawer flavours: inside `<wr-drawer>` it clears the
 * component's `open` model, and inside a `WrDrawerManager.open()` drawer it
 * closes the ref — optionally passing a `[wrDrawerClose]` value as the close
 * result (the component flavour has no result to carry, so the value is
 * ignored there). While the drawer is held, by `keepOpen` on `<wr-drawer>` or by
 * `WrDrawerRef.keepOpenWhile()`, a click does nothing and the host is marked
 * `aria-disabled`.
 *
 * @example
 * ```html
 * <wr-btn wrDrawerClose>Close</wr-btn>
 * <wr-btn color="primary" [wrDrawerClose]="true">Save</wr-btn>
 * ```
 */
@Directive({
  selector: '[wrDrawerClose]',
  host: {
    class: 'wr-drawer-close',
    '[class.wr-drawer-close--disabled]': 'held()',
    '(click)': 'close()',
  },
})
export class WrDrawerClose<R = unknown> {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('drawer');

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
   * Value to pass to `close()` for service-opened drawers. When unset — or
   * used as a bare attribute — the drawer closes with `undefined`.
   */
  readonly result = input<R | undefined, R | undefined | ''>(undefined, {
    alias: 'wrDrawerClose',
    // A bare `wrDrawerClose` attribute arrives as the empty string; that means
    // "no result", not a result of `''`.
    transform: value => (value === '' ? undefined : value),
  });

  private readonly drawer = inject(WrDrawer, { optional: true });
  private readonly ref = inject<WrDrawerRef<unknown, R>>(WR_DRAWER_REF, { optional: true });

  // Element injectors win, so a surrounding `<wr-drawer>` is the nearer
  // owner even when a service-opened drawer sits further up the tree.
  // `aria-disabled`, never `disabled`: the host may be a link or `<wr-btn>`,
  // and a native button's `disabled` belongs to the app's own binding.
  protected readonly held = computed(() => (this.drawer ? this.drawer.keepOpen() : (this.ref?.held() ?? false)));

  protected close(): void {
    if (this.drawer) {
      this.drawer.dismiss();
      return;
    }
    this.ref?.dismiss(this.result());
  }
}
