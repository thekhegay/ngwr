/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, TemplateRef, effect, inject, input } from '@angular/core';

import { WrSlots } from './slots';

/**
 * Hands a template to the shell: a routed screen cannot project into the frame
 * around its `<router-outlet>`, so it names a slot and the shell draws the
 * template where its `wrSlotOutlet` of that name stands.
 *
 * The template stays the screen's own: its bindings, handlers and injector are
 * the screen's. It leaves the slot when the screen is destroyed. When two
 * screens fill one slot the later one is shown, and the earlier one comes back
 * when the later one leaves.
 *
 * @example
 * ```html
 * <!-- shell -->
 * <wr-layout-header>
 *   <h1>Orders</h1>
 *   <ng-container wrSlotOutlet="actions" />
 * </wr-layout-header>
 *
 * <!-- a routed screen -->
 * <ng-container *wrSlot="'actions'">
 *   <button wr-btn (click)="create()">New order</button>
 * </ng-container>
 * ```
 *
 * @see https://ngwr.dev/reference/directives/slot
 */
@Directive({ selector: '[wrSlot]' })
export class WrSlot {
  /** Name of the slot to fill. */
  readonly name = input.required<string>({ alias: 'wrSlot' });

  constructor() {
    const slots = inject(WrSlots);
    const template = inject<TemplateRef<unknown>>(TemplateRef);

    effect(onCleanup => {
      const name = this.name();
      slots.add(name, template);
      onCleanup(() => slots.remove(name, template));
    });
  }
}
