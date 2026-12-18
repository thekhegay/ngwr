/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Service, type TemplateRef, signal } from '@angular/core';

/**
 * The templates the screens have handed to the shell, by slot name.
 *
 * `*wrSlot` writes it and `wrSlotOutlet` reads it. Inject it
 * to ask whether a slot is filled, to draw a divider beside it, say.
 *
 * @see https://ngwr.dev/reference/directives/slot
 */
@Service()
export class WrSlots {
  /** Every live template of a name, oldest first. The last one is shown. */
  private readonly stacks = signal<ReadonlyMap<string, readonly TemplateRef<unknown>[]>>(new Map());

  /** The template shown in the slot `name`, or `null`. A signal read: it follows the screens. */
  template(name: string): TemplateRef<unknown> | null {
    return this.stacks().get(name)?.at(-1) ?? null;
  }

  /** @internal */
  add(name: string, template: TemplateRef<unknown>): void {
    this.stacks.update(stacks => new Map(stacks).set(name, [...(stacks.get(name) ?? []), template]));
  }

  /**
   * Drops this template only. On navigation the next screen can register
   * before the old one is destroyed, and the old one must not take it along.
   *
   * @internal
   */
  remove(name: string, template: TemplateRef<unknown>): void {
    this.stacks.update(stacks => {
      const rest = (stacks.get(name) ?? []).filter(other => other !== template);
      const next = new Map(stacks);
      if (rest.length) next.set(name, rest);
      else next.delete(name);
      return next;
    });
  }
}
