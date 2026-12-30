/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { Component, ViewEncapsulation, computed, inject, input, signal } from '@angular/core';

import { wrCheckStyles } from 'ngwr/utils';

import { WR_STEPPER } from './tokens';
import type { WrStepStatus } from './types';

/**
 * One step in a {@link WrStepper}. Project as a child:
 *
 * ```html
 * <wr-stepper>
 *   <wr-step label="Account"> … </wr-step>
 *   <wr-step label="Profile" description="Optional"> … </wr-step>
 * </wr-stepper>
 * ```
 *
 * The stepper hides every step except the active one via a host class —
 * each step still mounts once, so component state survives navigation.
 *
 * @see https://ngwr.dev/reference/components/stepper
 */
@Component({
  selector: 'wr-step',
  template: '<ng-content />',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-step',
    '[class.wr-step--active]': 'isActive()',
    '(wr-reveal)': 'onReveal($event)',
  },
})
export class WrStep {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('stepper');
  }

  /** Header label. */
  readonly label = input<string>('');

  /** Secondary text shown under the label. */
  readonly description = input<string>('');

  /** Marks the step as optional in the header. */
  readonly optional = input(false, { transform: coerceBooleanProperty });

  /**
   * Override completion state. When unset, the stepper auto-derives it
   * from the active index (any step before `active` is completed).
   */
  readonly completed = input<boolean | null>(null);

  /** Disables the header — also blocks header clicks. */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * A problem to flag in the header: the number or the check mark gives way to
   * an error or a warning glyph, and the label takes the matching colour. It
   * changes nothing about navigation.
   *
   * @default null
   */
  readonly status = input<WrStepStatus | null>(null);

  /** @internal Stepper-assigned index. Set by the parent when contentChildren updates. */
  readonly index = signal(-1);

  private readonly stepper = inject(WR_STEPPER);

  protected readonly isActive = computed(() => this.index() === this.stepper.active());

  /** `wrFocusFirstInvalid` asks for a field in this step. */
  protected onReveal(event: Event): void {
    if (this.stepper.reveal?.(this.index())) event.preventDefault();
  }
}
