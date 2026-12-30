/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, ViewEncapsulation, computed, effect, inject, input, model } from '@angular/core';

import { wrRandomId, wrCheckStyles } from 'ngwr/utils';

import { wrCollapseHeadingLevel } from './heading-level';
import { WR_COLLAPSE_GROUP } from './tokens';
import type { WrCollapseHeadingLevel, WrCollapseIndicator } from './types';

/**
 * Expandable panel with a clickable header. Two-way binds the `open`
 * state. When wrapped in `<wr-collapse-group accordion>`, only one
 * sibling can be open at a time. A panel nested in another panel's body is
 * not part of the outer group.
 *
 * @example
 * ```html
 * <wr-collapse title="Section title">
 *   Section body…
 * </wr-collapse>
 *
 * <wr-collapse-group accordion>
 *   <wr-collapse title="A">…</wr-collapse>
 *   <wr-collapse title="B">…</wr-collapse>
 * </wr-collapse-group>
 * ```
 *
 * @see https://ngwr.dev/reference/components/collapse
 */
@Component({
  selector: 'wr-collapse',
  templateUrl: './collapse.html',
  imports: [NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  // See `WrAlert`: a static `title=` feeds the input AND lands on the host,
  // where the browser draws it as a tooltip over the whole component.
  host: { class: 'wr-collapse', '[class]': 'classes()', '[attr.title]': 'null' },
  // The body is projected content, so a panel in it would resolve this one's group.
  providers: [{ provide: WR_COLLAPSE_GROUP, useValue: null }],
})
export class WrCollapse {
  /** Header text. */
  readonly title = input.required<string>();

  /** Two-way bindable open/closed state. @default false */
  readonly open = model<boolean>(false);

  /** Disable interaction. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Draws the frame, the panel background and the rounded corners. Turn it off for a
   * flat list: no frame, rows split by a divider line between neighbours.
   * @default true
   */
  readonly bordered = input(true, { transform: coerceBooleanProperty });

  /**
   * The header glyph: `chevron` turns over, `plus` becomes a minus while open.
   * @default 'chevron'
   */
  readonly indicator = input<WrCollapseIndicator>('chevron');

  /**
   * Wraps the header button in an element with `role="heading"` at this `aria-level`
   * (1 to 6). When unset the group's level applies; with neither the header is a bare button.
   * @default null
   */
  readonly headingLevel = input<WrCollapseHeadingLevel | null, unknown>(null, { transform: wrCollapseHeadingLevel });

  /** Identity used by the parent group when tracking children. @internal */
  readonly id = { name: wrRandomId('wr-collapse') };

  /** DOM id for the body element, referenced by header's `aria-controls`. */
  protected readonly bodyId = `wr-collapse-body-${this.id.name}`;

  private readonly group = inject(WR_COLLAPSE_GROUP, { optional: true, skipSelf: true });
  private readonly destroyRef = inject(DestroyRef);

  protected readonly level = computed(() => this.headingLevel() ?? this.group?.headingLevel() ?? null);

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    if (this.open()) parts.push('wr-collapse--open');
    if (!this.bordered()) parts.push('wr-collapse--flat');
    if (this.disabled()) parts.push('wr-collapse--disabled');
    return parts.join(' ');
  });

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('collapse');
    if (this.group) {
      this.group.register({ id: this.id, close: () => this.open.set(false) });
      this.destroyRef.onDestroy(() => this.group?.unregister(this.id));

      // Tell the group whenever we open — group decides whether to close siblings.
      effect(() => {
        if (this.open()) this.group?.notifyOpened(this.id);
      });
    }
  }

  /** Open the panel. */
  /** `wrFocusFirstInvalid` asks for a field in the body. */
  protected reveal(event: Event): void {
    if (this.open() || this.disabled()) return;
    this.open.set(true);
    event.preventDefault();
  }

  openPanel(): void {
    if (this.disabled()) return;
    this.open.set(true);
  }

  /** Close the panel. */
  close(): void {
    this.open.set(false);
  }

  /** Toggle the panel. */
  toggle(): void {
    if (this.disabled()) return;
    this.open.update(v => !v);
  }
}
