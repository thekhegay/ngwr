/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import {
  Component,
  ElementRef,
  HostAttributeToken,
  ViewEncapsulation,
  computed,
  forwardRef,
  inject,
  input,
  model,
  output,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { useFormFieldAria } from 'ngwr/form';
import { wrCheckStyles } from 'ngwr/utils';

import { WR_CHECKBOX_GROUP } from './tokens';
import type { WrCheckboxGroupContext } from './types';

/**
 * Manages a group of `<wr-checkbox>` children as a single form value — an
 * array of the checked items' **`checkboxValue`** inputs, not their `value`.
 * `FormCheckboxControl` reserves `value` for the form value, so a child's
 * boolean state is `checked` and its group identity is `checkboxValue`; a
 * leftover static `value="x"` lands on the host as a plain DOM attribute, and
 * every box in the group keeps the default identity `null` and toggles
 * together.
 *
 * A signal-forms native control: it implements `FormValueControl<unknown[]>`,
 * so `[formField]` binds to its `value` model. `[(value)]` works standalone,
 * and classic `[(ngModel)]` / reactive forms keep working through the bridge.
 *
 * @example
 * ```html
 * <wr-checkbox-group [formField]="form.features">
 *   <wr-checkbox checkboxValue="autosave">Autosave</wr-checkbox>
 *   <wr-checkbox checkboxValue="notifications">Notifications</wr-checkbox>
 *   <wr-checkbox checkboxValue="darkmode">Dark mode</wr-checkbox>
 * </wr-checkbox-group>
 * ```
 *
 * @see https://ngwr.dev/reference/components/checkbox
 */
@Component({
  selector: 'wr-checkbox-group',
  template: '<ng-content />',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-checkbox-group',
    role: 'group',
    // `<label for>` binds only to a labelable element, which a `role="group"`
    // is not, so the field's own label reached this host through nothing and
    // the group announced no name at all. Same call `wr-radio-group` and
    // `wr-rating` already make.
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-label]': 'hostAriaLabel()',
    '[attr.aria-invalid]': 'fieldAria.ariaInvalid()',
    '[attr.aria-describedby]': 'fieldAria.describedBy()',
  },
  providers: [
    {
      provide: WR_CHECKBOX_GROUP,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrCheckboxGroup),
    },
  ],
})
export class WrCheckboxGroup implements FormValueControl<unknown[]>, WrCheckboxGroupContext {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('checkbox');
  }

  /**
   * Disable every child checkbox. Bound automatically from the field's
   * disabled state when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse edits on every child while they stay focusable and the value still
   * submits. Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * No `aria-readonly` on the host: role `group` does not support it (the state
   * is not global), so each child box mirrors its own instead.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /** The surrounding `<wr-form-field>`'s error state. @internal */
  protected readonly fieldAria = useFormFieldAria();
  /**
   * The author's own `aria-labelledby`, read as a static host attribute.
   *
   * A host binding WRITES the attribute, so binding the field's label
   * unconditionally would REMOVE a reference the consumer put there by hand:
   * `<wr-segmented aria-labelledby="range-question">` went nameless the moment
   * the field's label was `null`, which a harness spec caught one commit after
   * it was introduced. `HostAttributeToken` reads it at construction without
   * touching the DOM, so this stays SSR-safe, and the author's own reference
   * wins — the same precedence `[ariaLabel]` has everywhere else.
   */
  private readonly ownLabelledBy = inject(new HostAttributeToken('aria-labelledby'), { optional: true });
  private readonly ownAriaLabel = inject(new HostAttributeToken('aria-label'), { optional: true });
  /** `ariaLabel` unless the author's `aria-labelledby` names it, else the author's own `aria-label`. */
  protected readonly hostAriaLabel = computed(
    () => (this.ownLabelledBy ? null : this.ariaLabel()) ?? this.ownAriaLabel
  );

  /** The surrounding field's label, unless the author named the control. */
  protected readonly labelledBy = computed(
    () => this.ownLabelledBy ?? (this.ariaLabel() ? null : this.fieldAria.labelledBy())
  );

  /**
   * Accessible name of the group, for one with no visible label. An
   * `aria-labelledby` on the element wins over it, and it wins over the label
   * of a surrounding `<wr-form-field>`.
   */
  readonly ariaLabel = input<string | null>(null);

  /** The checked items' values. Bound by `[formField]`, or two-way via `[(value)]`. */
  readonly value = model<unknown[]>([]);

  /** Emitted when a child toggles so a bound field can mark itself touched. */
  readonly touch = output<void>();

  // The current selection as a guaranteed array — a classic-forms binding can
  // write null even though the type is `unknown[]`, so normalise every read.
  private readonly selected = computed<readonly unknown[]>(() => {
    const v = this.value();
    return Array.isArray(v) ? v : [];
  });

  /** Effective disabled state (WrCheckboxGroupContext). */
  readonly isDisabled = computed(() => this.disabled());

  /** Effective readonly state (WrCheckboxGroupContext). */
  readonly isReadonly = computed(() => this.readonly());

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * Focus the group — what Signal Forms calls to focus this control. The first
   * enabled box takes it, which is where Tab lands: the host is a `role="group"`
   * with no tab stop of its own, and a disabled box has none either.
   */
  focus(options?: FocusOptions): void {
    this.host.nativeElement.querySelector<HTMLInputElement>('.wr-checkbox__input:not(:disabled)')?.focus(options);
  }

  // WrCheckboxGroupContext

  private readonly selectedSet = computed(() => new Set<unknown>(this.selected()));

  isSelected(value: unknown): boolean {
    return this.selectedSet().has(value);
  }

  toggle(value: unknown): void {
    if (this.isDisabled() || this.isReadonly()) return;
    const current = this.selected();
    const next = current.includes(value) ? current.filter(v => v !== value) : [...current, value];
    this.value.set(next);
    this.touch.emit();
  }

  /** @internal A child checkbox lost focus — see {@link WrCheckboxGroupContext.blurred}. */
  blurred(): void {
    this.touch.emit();
  }
}
