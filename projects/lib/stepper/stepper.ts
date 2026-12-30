/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import {
  Component,
  ViewEncapsulation,
  computed,
  contentChildren,
  effect,
  forwardRef,
  input,
  model,
  output,
  untracked,
} from '@angular/core';

import { useI18nText } from 'ngwr/i18n';
import { wrCheckStyles } from 'ngwr/utils';

import { WrStep } from './step';
import { WR_STEPPER, type WrStepperContext } from './tokens';

/**
 * Multi-step wizard container. Children are `<wr-step>` components — the
 * stepper renders one numbered header per step (with connectors) and the
 * body of the currently active one.
 *
 * Two-way bind `[(active)]` to the active step index. Set `linear="true"`
 * to forbid jumping past incomplete steps. With `controlled` the stepper asks
 * through `activeRequest` and moves only when the app writes `active`.
 *
 * @example
 * ```html
 * <wr-stepper [(active)]="step" linear>
 *   <wr-step label="Account">…</wr-step>
 *   <wr-step label="Profile">…</wr-step>
 *   <wr-step label="Confirm">…</wr-step>
 * </wr-stepper>
 * ```
 *
 * @see https://ngwr.dev/reference/components/stepper
 */
@Component({
  selector: 'wr-stepper',
  templateUrl: './stepper.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-stepper', '[class]': 'classes()' },
  providers: [
    {
      provide: WR_STEPPER,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrStepper),
    },
  ],
})
export class WrStepper implements WrStepperContext {
  /** Index of the currently visible step. */
  readonly active = model(0);

  /**
   * Leave `active` to the app. A header click, `next()`, `prev()` and `goTo()`
   * emit `activeRequest` with the step asked for and write nothing: the stepper
   * stays on the bound step until the app binds a new one. A bound `active`
   * outside the range is asked for as the nearest step through `activeRequest`.
   * `linear` and a disabled step refuse a header click as before. For a wizard
   * that saves or checks a step on the server before it moves on.
   *
   * @default false
   */
  readonly controlled = input(false, { transform: coerceBooleanProperty });

  /**
   * The step the user asked for. Emitted only while `controlled`, in place of
   * the write to `active`.
   */
  readonly activeRequest = output<number>();

  /** Layout direction. @default 'horizontal' */
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');

  /** Lock steps after the latest completed one. @default false */
  readonly linear = input(false, { transform: coerceBooleanProperty });

  /**
   * Drop a horizontal stepper to a vertical layout when its own box is too
   * narrow for the row (a container query on its own width, not the
   * viewport — so it adapts inside a narrow column or side panel). No effect
   * when `orientation` is already `vertical`. @default true
   */
  readonly responsive = input(true, { transform: coerceBooleanProperty });

  /**
   * In a narrow box, keep a horizontal stepper in its row and draw only the
   * current step's label: the other steps show their number or status mark.
   * Their names and states are still read by a screen reader. It takes the place
   * of the `responsive` vertical layout, and works with `responsive` off too.
   *
   * @default false
   */
  readonly compact = input(false, { transform: coerceBooleanProperty });

  protected readonly steps = contentChildren(WrStep);

  /**
   * The word of the "optional" badge, which sits inside the header button's label
   * and so is part of each optional step's accessible name. One input on the
   * stepper covers every step. Falls back to `stepper.optional`, then `'optional'`.
   */
  readonly optionalLabel = input<string | null>(null);

  /**
   * The word a completed step's header button carries after its label, visually
   * hidden: the check mark that replaces the number is `aria-hidden`. Falls back
   * to `stepper.completed`, then `'completed'`.
   */
  readonly completedLabel = input<string | null>(null);

  /**
   * The word a step with `status="error"` carries after its label, visually
   * hidden: the glyph that replaces the number is `aria-hidden`. Falls back to
   * `stepper.error`, then `'error'`.
   */
  readonly errorLabel = input<string | null>(null);

  /**
   * The word a step with `status="warning"` carries after its label, visually
   * hidden. Falls back to `stepper.warning`, then `'warning'`.
   */
  readonly warningLabel = input<string | null>(null);

  protected readonly resolvedOptionalLabel = useI18nText(this.optionalLabel, 'stepper.optional', 'optional');
  protected readonly resolvedCompletedLabel = useI18nText(this.completedLabel, 'stepper.completed', 'completed');
  protected readonly resolvedErrorLabel = useI18nText(this.errorLabel, 'stepper.error', 'error');
  protected readonly resolvedWarningLabel = useI18nText(this.warningLabel, 'stepper.warning', 'warning');

  protected readonly classes = computed(() => {
    const parts = [`wr-stepper--${this.orientation()}`];
    if (this.linear()) parts.push('wr-stepper--linear');
    if (this.responsive()) parts.push('wr-stepper--responsive');
    if (this.compact()) parts.push('wr-stepper--compact');
    return parts.join(' ');
  });

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('stepper');
    // Push each step's index down so it can compute its own active state.
    effect(() => {
      this.steps().forEach((step, i) => step.index.set(i));
    });

    // `active` is a plain `model`, so `[(active)]` and an `@if`-shrunk step list
    // both write into it unchecked — only `goTo` clamped. Out of range no step
    // matches `.wr-step--active`, and since `.wr-step` is `display: none` until it
    // does, the stepper renders its header row over an empty body with no header
    // carrying `aria-current="step"`. Same guard as `wr-carousel`; the `last < 0`
    // return keeps it quiet until `contentChildren` resolves.
    effect(() => {
      const last = this.steps().length - 1;
      if (last < 0) return;
      const current = this.active();
      // NaN and a fraction from the host are repaired here: `Math.min` and `Math.max` keep NaN.
      const clamped = Number.isFinite(current) ? Math.min(Math.max(0, Math.floor(current)), last) : 0;
      if (clamped === current) return;
      if (this.controlled()) untracked(() => this.activeRequest.emit(clamped));
      else this.active.set(clamped);
    });
  }

  /** Is the step at `index` considered completed? */
  protected isCompleted(index: number): boolean {
    const override = this.steps()[index]?.completed();
    if (override !== null && override !== undefined) return override;
    return index < this.active();
  }

  /** Is the step at `index` reachable for direct header clicks? */
  protected isReachable(index: number): boolean {
    if (this.steps()[index]?.disabled()) return false;
    if (!this.linear()) return true;
    if (index <= this.active()) return true;
    for (let i = 0; i < index; i++) {
      if (!this.isCompleted(i)) return false;
    }
    return true;
  }

  protected onHeaderClick(index: number): void {
    if (this.isReachable(index)) this.goTo(index);
  }

  /** @internal `WrStepperContext` — see the token's docs. */
  reveal(index: number): boolean {
    if (index < 0 || index === this.active() || !this.isReachable(index)) return false;
    this.goTo(index);
    return true;
  }

  // Imperative API

  goTo(index: number): void {
    const last = this.steps().length - 1;
    if (last < 0) return;
    const clamped = Number.isNaN(index) ? 0 : Math.min(Math.max(0, Math.floor(index)), last);
    if (!this.controlled()) this.active.set(clamped);
    else if (clamped !== this.active()) this.activeRequest.emit(clamped);
  }

  next(): void {
    this.goTo(this.active() + 1);
  }

  prev(): void {
    this.goTo(this.active() - 1);
  }
}
