/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { Directive, ElementRef, HostAttributeToken, type OnInit, computed, inject, input, output } from '@angular/core';

import { WR_FORM_FIELD, useFormFieldAria } from 'ngwr/form';
import { wrCheckStyles } from 'ngwr/utils';

import type { WrInputSize } from '../types';

/**
 * Applies ngwr input styling to a native `<input>`, `<textarea>` or `<select>`.
 *
 * Because this is an attribute directive on the real `<input>` (not a wrapper
 * component), any other directive that targets `input` — `[(ngModel)]`,
 * `[formControl]`, validators, third-party libraries like `ngx-mask` — composes
 * naturally on the same element.
 *
 * @example
 * ```html
 * <input wrInput [(ngModel)]="name" placeholder="Your name" />
 *
 * <!-- Works with ngx-mask, validators, etc. -->
 * <input wrInput [(ngModel)]="phone" mask="(000) 000-0000" />
 * ```
 *
 * A `<select>` draws a chevron, unless it is a list (`multiple`, or a native
 * `size` above 1). Write that native `size` statically or as `[attr.size]`: a
 * bound `[size]` is this directive's control size.
 *
 * ```html
 * <select wrInput [formControl]="country">
 *   <option value="kz">Kazakhstan</option>
 * </select>
 * ```
 *
 * For prefix / suffix / password-toggle layouts, wrap the input in
 * `<wr-input-group>`.
 *
 * @see https://ngwr.dev/reference/components/input
 */
@Directive({
  selector: 'input[wrInput], textarea[wrInput], select[wrInput]',
  host: {
    class: 'wr-input',
    '[class]': 'classes()',
    '[attr.id]': 'resolvedId',
    '[attr.aria-invalid]': 'ariaInvalid()',
    '[attr.aria-describedby]': 'describedBy()',
    '[attr.aria-required]': 'ariaRequired()',
    '(input)': 'onInput()',
  },
})
export class WrInput implements OnInit {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly field = inject(WR_FORM_FIELD, { optional: true });

  /**
   * Read once, at construction: a static `id=""` in the template is already on
   * the element by the time a directive is instantiated, and it must win over
   * the field's generated one.
   */
  private readonly ownId = this.host.nativeElement.getAttribute('id');

  /**
   * What the template bound, read once with no field around: a host binding's first
   * `null` takes the attribute off the element.
   */
  private bound: Readonly<Record<'id' | 'describedBy' | 'invalid', string | null>> | null = null;

  /**
   * Adopts the surrounding `<wr-form-field>`'s `controlId`, so the label it
   * already rendered actually points at this element. Without this the `for`
   * referenced an id that existed nowhere and the input had no label at all.
   */
  protected get resolvedId(): string | null {
    return this.ownId ?? this.field?.controlId() ?? this.bound?.id ?? null;
  }

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('input');
    // Tell the field which id actually stuck. Without this its `<label for>` keeps
    // pointing at the generated id while this element answers to the author's own —
    // a label referencing nothing, which is the same as having none.
    if (this.ownId) this.field?.adoptControlId(this.ownId);
  }

  /**
   * Announced state, taken from the surrounding `<wr-form-field>`.
   *
   * The field renders the message but cannot reach the projected control, so
   * the control reads back: without this the error is visible on screen and
   * invisible to a screen reader, which never learns the field is invalid or
   * what the message says.
   */
  // Through the shared helper, not a local pair: the hint is described by
  // `hintId`, which only `useFormFieldAria()` composes, and `aria-invalid` keys
  // on the error COUNT rather than on "something is described". Hand-rolled here,
  // these three announced the error and never the hint — and `<input wrInput>` is
  // the control the report was filed against.
  private readonly fieldAria = useFormFieldAria();

  private readonly ownDescribedBy = inject(new HostAttributeToken('aria-describedby'), { optional: true });
  private readonly ownInvalid = inject(new HostAttributeToken('aria-invalid'), { optional: true });

  /** The template's own description is read along with the field's. */
  protected describedBy(): string | null {
    const ids = [this.ownDescribedBy, this.fieldAria.describedBy()].filter(Boolean).join(' ');
    return ids || (this.bound?.describedBy ?? null);
  }

  protected ariaInvalid(): string | null {
    return this.fieldAria.ariaInvalid() ?? this.ownInvalid ?? this.bound?.invalid ?? null;
  }

  ngOnInit(): void {
    if (this.field) return;
    const el = this.host.nativeElement;
    this.bound = {
      id: el.getAttribute('id'),
      describedBy: el.getAttribute('aria-describedby'),
      invalid: el.getAttribute('aria-invalid'),
    };
  }

  /**
   * The field's text on every `input` event, typed as a string. A typed
   * replacement for `(input)="q.set($any($event.target).value)"`. An output
   * only: the directive holds no `value`, so `[formField]` and `[(ngModel)]`
   * keep binding to the native element.
   *
   * @example
   * ```html
   * <input wrInput (valueInput)="query.set($event)" />
   * ```
   */
  readonly valueInput = output<string>();

  protected onInput(): void {
    this.valueInput.emit((this.host.nativeElement as HTMLInputElement).value);
  }

  /**
   * The template's own `aria-required`, which wins over the field's. Not read off the
   * element, where a server render has left the field's.
   */
  private readonly ownAriaRequired = inject(new HostAttributeToken('aria-required'), { optional: true });

  /**
   * Native `required` (including the one Signal Forms binds) already announces it,
   * so the field's `required` only fills in when neither is there.
   */
  protected ariaRequired(): string | null {
    if (this.ownAriaRequired !== null) return this.ownAriaRequired;
    if ((this.host.nativeElement as HTMLInputElement).required) return null;
    return this.fieldAria.ariaRequired();
  }

  /**
   * Control size. @default 'md'
   *
   * Called `wrSize` until v14, to dodge the native `<input size>` attribute —
   * which measures the field in characters and which `.wr-input`'s `width: 100%`
   * has always overridden, so the clash it guarded against was never observable.
   * It made this the one size input in the catalog spelled differently from the
   * other twenty-three. The cost of the change is that a consumer who wanted the
   * NATIVE `size` on an ngwr input can no longer have it — but `width: 100%`
   * meant they never did.
   */
  readonly size = input<WrInputSize, WrInputSize | `${number}`>('md', {
    // A number is the native `size` of a `<select>`, the rows it lists.
    transform: value => (value === 'sm' || value === 'lg' ? value : 'md'),
  });

  /** Pill-shaped corners. @default false */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-input--${size}`);
    if (this.rounded()) parts.push('wr-input--rounded');
    return parts.join(' ');
  });
}
