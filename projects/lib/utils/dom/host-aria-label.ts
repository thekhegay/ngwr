/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ElementRef, HostAttributeToken, effect, inject } from '@angular/core';

import { wrSetAttribute } from './set-attribute';

/**
 * Writes `label` as the host's `aria-label` while it has one, and puts the
 * author's own attribute back when it does not.
 *
 * Not a host binding: bound to `null`, that would remove an `aria-label` the
 * consumer wrote on the element. Call it in an injection context.
 *
 * @internal
 */
export function wrHostAriaLabel(label: () => string | null | undefined): void {
  const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
  const own = inject(new HostAttributeToken('aria-label'), { optional: true });
  let written = false;

  effect(() => {
    const value = label();
    if (value) {
      wrSetAttribute(host, 'aria-label', value);
      written = true;
    } else if (written) {
      wrSetAttribute(host, 'aria-label', own);
      written = false;
    }
  });
}
