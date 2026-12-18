/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, ViewContainerRef, computed, effect, inject, input, untracked } from '@angular/core';

import { WrSlots } from './slots';

/**
 * The place in the shell where a screen's `*wrSlot` template of the
 * same name is drawn. Empty while no screen fills it.
 *
 * @example
 * ```html
 * <ng-container wrSlotOutlet="actions" />
 * ```
 *
 * @see https://ngwr.dev/reference/directives/slot
 */
@Directive({ selector: '[wrSlotOutlet]' })
export class WrSlotOutlet {
  /** Name of the slot to draw. */
  readonly name = input.required<string>({ alias: 'wrSlotOutlet' });

  constructor() {
    const slots = inject(WrSlots);
    const container = inject(ViewContainerRef);

    // Every slot shares one signal: without this, a change to another slot
    // would rebuild this view and drop its focus and typed text.
    const shown = computed(() => slots.template(this.name()));

    effect(() => {
      const template = shown();
      untracked(() => {
        container.clear();
        if (template) container.createEmbeddedView(template);
      });
    });
  }
}
