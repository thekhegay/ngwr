/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import {
  Component,
  type ElementRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';
import type { FormCheckboxControl } from '@angular/forms/signals';

import { useFormFieldAria } from 'ngwr/form';
import { WrSpinner } from 'ngwr/spinner';
import { wrRandomId, wrCheckStyles } from 'ngwr/utils';

/** Whether `el` holds text, or an element with a name of its own, that can label a control. */
function hasNamingText(el: HTMLElement): boolean {
  return (el.textContent ?? '').trim() !== '' || el.querySelector('[aria-label], img[alt]:not([alt=""])') !== null;
}

/**
 * Boolean toggle with an iOS-style slider.
 *
 * A signal-forms native control: it implements `FormCheckboxControl`, so
 * `[formField]` binds straight to its `checked` model — no
 * `ControlValueAccessor` in between. `[(checked)]` works standalone.
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-switch [formField]="form.notifications">Notifications</wr-switch>
 *
 * <!-- standalone two-way binding -->
 * <wr-switch [(checked)]="enabled">Notifications</wr-switch>
 * ```
 *
 * @see https://ngwr.dev/reference/components/switch
 */
export type WrSwitchSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'wr-switch',
  templateUrl: './switch.html',
  encapsulation: ViewEncapsulation.None,
  imports: [WrSpinner],
  host: {
    class: 'wr-switch',
    '[class]': 'classes()',
    // The `id` input belongs to the native input, not to this element — a static
    // `id="x"` would otherwise be written here too and leave the document with
    // two elements sharing it, which is what broke `<label for>`.
    '[attr.id]': 'null',
  },
})
export class WrSwitch implements FormCheckboxControl {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('switch');

    afterNextRender(() => this.rendered.set(true));

    // `hasText` only matters while a form field's label could name the box, so
    // the observer exists only then.
    effect(onCleanup => {
      if (!this.rendered() || !(!this.ariaLabel() && this.fieldAria.labelledBy() !== null)) return;
      const text = this.textEl().nativeElement;
      const sync = (): void => this.hasText.set(hasNamingText(text));
      sync();
      if (typeof MutationObserver === 'undefined') return;
      const observer = new MutationObserver(sync);
      observer.observe(text, { childList: true, characterData: true, subtree: true });
      onCleanup(() => observer.disconnect());
    });
  }

  /**
   * Accessible name for a switch used WITHOUT projected text. The wrapping
   * `<label>` names the control whenever content is projected; with none, the
   * label is empty and the input has no name at all.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * Stable id used to associate the native input with its label. Lands on the
   * inner `<input>`; the host never keeps it.
   */
  readonly id = input<string>(wrRandomId('wr-switch'));

  /**
   * Disable the switch. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse edits while staying focusable and submittable. Bound automatically
   * from the field's readonly state when used with `[formField]`.
   *
   * A native checkbox ignores the `readonly` attribute, so this cancels the
   * click's activation behaviour instead — which covers Space too, since the key
   * arrives as a click — and mirrors the state as `aria-readonly`, which role
   * `switch` supports.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /**
   * Show a spinner in the thumb and mark the input `aria-busy`. Clicks and Space
   * are ignored meanwhile. The switch stays focusable and is not disabled, so
   * focus does not leave it while a request is in flight.
   *
   * @default false
   */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * Leave `checked` to the app. A click or Space emits `checkedRequest` with the
   * state the user asked for and writes nothing: the switch keeps showing
   * `checked` until the app binds a new value. For a direct `[checked]` binding
   * to a server value, not for a form field: with `[formField]` the form owns
   * the value.
   *
   * @default false
   */
  readonly controlled = input(false, { transform: coerceBooleanProperty });

  /** The surrounding `<wr-form-field>`'s error state. @internal */
  protected readonly fieldAria = useFormFieldAria();

  /** Control size — shares the `--wr-control-*` contract. @default 'md' */
  readonly size = input<WrSwitchSize>('md');

  /** On / off state. Bound by `[formField]`, or two-way via `[(checked)]`. */
  readonly checked = model<boolean>(false);

  /**
   * The state the user asked for. Emitted only while `controlled`, in place of
   * the write to `checked`.
   */
  readonly checkedRequest = output<boolean>();

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  private readonly native = viewChild.required<ElementRef<HTMLInputElement>>('native');
  private readonly textEl = viewChild.required<ElementRef<HTMLElement>>('text');

  /**
   * Whether the projected content names the switch. Assumed `true` until the
   * first render has looked, so the server renders the own-label path.
   */
  private readonly hasText = signal(true);
  private readonly rendered = signal(false);

  /**
   * The input's `aria-labelledby`: the surrounding field's label, only for a
   * switch with no text of its own and no `ariaLabel`. With text, that text is
   * the name and the field's label is not joined to it.
   */
  protected readonly labelledBy = computed(() =>
    this.hasText() || this.ariaLabel() ? null : this.fieldAria.labelledBy()
  );

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-switch--${size}`);
    if (this.checked()) parts.push('wr-switch--checked');
    if (this.disabled()) parts.push('wr-switch--disabled');
    else if (this.readonly()) parts.push('wr-switch--readonly');
    if (this.loading()) parts.push('wr-switch--loading');
    return parts.join(' ');
  });

  /**
   * Focus the switch — what Signal Forms calls to focus this control. The native
   * input takes it, since the host has no tab stop of its own; a disabled switch
   * refuses, as a disabled input always does.
   */
  focus(options?: FocusOptions): void {
    this.native().nativeElement.focus(options);
  }

  // Template handlers

  /**
   * Cancel the toggle while readonly or loading. `change` never fires for a click whose
   * default was prevented, so this is the only guard the pointer and Space paths
   * need; `onInputChange` keeps its own for a synthetic `change`.
   */
  protected onInputClick(event: Event): void {
    if (this.readonly() || this.loading()) event.preventDefault();
  }

  protected onInputChange(event: Event): void {
    const native = event.target as HTMLInputElement;
    if (this.readonly() || this.loading()) {
      // A synthetic `change` cannot be prevented — put the DOM back instead.
      native.checked = this.checked();
      return;
    }
    const next = native.checked;
    if (this.controlled()) {
      // The box toggled itself, and an unchanged `[checked]` binding is never
      // written again, so the DOM goes back by hand.
      native.checked = this.checked();
      this.checkedRequest.emit(next);
      return;
    }
    this.checked.set(next);
  }

  protected onInputBlur(): void {
    this.touch.emit();
  }
}
