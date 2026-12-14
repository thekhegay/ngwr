/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ElementRef, Renderer2, type Signal, effect, inject } from '@angular/core';

/**
 * Disables an overlay's own dismiss button while the overlay is held open. Focus
 * on the button moves to the panel first, or the browser drops it on `<body>`;
 * the panel has no `tabindex` unless it took the initial focus.
 *
 * @internal
 */
export function wrHoldOverlayClose(button: HTMLButtonElement, panel: HTMLElement | null, held: boolean): void {
  if (held && panel && button.ownerDocument.activeElement === button) {
    if (!panel.hasAttribute('tabindex')) panel.setAttribute('tabindex', '-1');
    panel.focus();
  }
  button.disabled = held;
}

/**
 * Marks the host of a close directive `aria-disabled` while `held` reads `true`.
 * Call it in an injection context.
 *
 * Written only while held, never bound: a host binding would also write `null`
 * at rest, over the `aria-disabled` a `<a wr-btn>` sets for itself. That owner
 * can write during the hold too, even the value already there, so its writes are
 * observed and the last one is what the release puts back.
 *
 * @internal
 */
export function wrMarkHeld(held: Signal<boolean>): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const renderer = inject(Renderer2);
  const name = 'aria-disabled';

  effect(onCleanup => {
    if (!held()) return;
    let owned = host.getAttribute(name);
    renderer.setAttribute(host, name, 'true');

    const read = (): void => {
      owned = host.getAttribute(name);
    };
    // None on the server, where nothing writes after the render either.
    const observer =
      typeof MutationObserver === 'undefined'
        ? null
        : new MutationObserver((_, self) => {
            read();
            if (owned === 'true') return;
            renderer.setAttribute(host, name, 'true');
            self.takeRecords();
          });
    observer?.observe(host, { attributeFilter: [name] });

    onCleanup(() => {
      if (observer?.takeRecords().length) read();
      observer?.disconnect();
      if (owned === null) renderer.removeAttribute(host, name);
      else renderer.setAttribute(host, name, owned);
    });
  });
}
