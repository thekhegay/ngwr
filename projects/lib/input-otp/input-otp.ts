/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import {
  Component,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  type ElementRef,
  untracked,
  viewChildren,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { useFormFieldAria } from 'ngwr/form';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { wrIsComposing, wrCheckStyles } from 'ngwr/utils';

import type { WrInputOtpMode, WrInputOtpSize } from './types';

/**
 * Fixed-length one-time-code input. Renders one `<input>` per character,
 * auto-advances focus on typing, handles paste of a full code, and supports
 * masking like a password field.
 *
 * A signal-forms native control: it implements `FormValueControl<string>`, so
 * `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone. Emits
 * `completed` whenever the code changes while all cells are filled (useful for
 * auto-submission).
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-input-otp [formField]="form.code" length="6" (completed)="verify($event)" />
 *
 * <!-- standalone two-way binding -->
 * <wr-input-otp [(value)]="code" length="6" (completed)="verify($event)" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/input-otp
 */
@Component({
  selector: 'wr-input-otp',
  templateUrl: './input-otp.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-input-otp',
    '[class]': 'classes()',
    role: 'group',
    '[attr.aria-label]': 'groupName()',
    '[attr.aria-labelledby]': 'labelledBy()',
  },
})
export class WrInputOtp implements FormValueControl<string> {
  private readonly dir = inject(Directionality, { optional: true });
  private readonly injector = inject(Injector);

  /** Accessible name of the whole strip. Falls back to `inputOtp.label`. */
  readonly ariaLabel = input<string | null>(null);

  protected readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'inputOtp.label', 'Verification code');

  /** Number of cells to render. Clamped to `[1, 20]`. @default 6 */
  readonly length = input(6, {
    transform: (v: unknown): number => Math.max(1, Math.min(20, coerceNumberProperty(v, 6))),
  });

  /** Character set per cell. @default 'numeric' */
  readonly mode = input<WrInputOtpMode>('numeric');

  /**
   * Control size — shares the `--wr-control-*` contract. A box carries no size
   * of its own: the host modifier sets `--wr-input-otp-size` / `-font` /
   * `-radius` / `-gap` and every box reads them from the cascade, so one value
   * sizes the whole strip however many boxes `length` renders. @default 'md'
   */
  readonly size = input<WrInputOtpSize>('md');

  /**
   * Pill-shaped corners. Every box takes them, so a square box draws a circle.
   * @default false
   */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  /** Mask the typed characters like a password. @default false */
  readonly mask = input(false, { transform: coerceBooleanProperty });

  /**
   * Disable interaction. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse edits while every box stays focusable and the code still submits.
   * Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * Each box is a real text input, so this is the native `readonly` attribute —
   * arrow keys, Home / End and selection keep working, which is the whole
   * difference from `disabled`. Paste is cancelled too, since a `paste` still
   * reaches a read-only input even though typing does not.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /**
   * The surrounding `<wr-form-field>`'s error state — bound per BOX rather than
   * on the `role="group"` host, because the box is what takes focus and a reader
   * queries the focused element.
   *
   * @internal
   */
  protected readonly fieldAria = useFormFieldAria();

  /**
   * The field's label names the strip, when there is one.
   *
   * The host is a `role="group"`, which `<wr-form-field>`'s `<label for>` cannot
   * reach — `for` binds only to a labelable element — so a field wrapping this
   * rendered a label that named nothing and the strip announced its own generic
   * default instead. An explicit `ariaLabel` still wins over both.
   */
  protected readonly labelledBy = computed(() => (this.ariaLabel() ? null : this.fieldAria.labelledBy()));

  /** `null` while the field's label carries the name, or the two are announced together. */
  protected readonly groupName = computed(() => (this.labelledBy() ? null : this.resolvedAriaLabel()));

  /** Character shown in empty cells. @default '•' */
  readonly placeholder = input<string>('•');

  /** The entered code. Bound by `[formField]`, or two-way via `[(value)]`. */
  readonly value = model<string>('');

  /**
   * Fires on every change made while every cell holds a character — so
   * correcting a digit of an already-complete code emits again. Not latched on
   * the incomplete-to-complete transition: a host auto-submitting on it has to
   * guard its own re-entry, and gets the corrected code for free.
   */
  readonly completed = output<string>();

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  protected readonly cells = signal<readonly string[]>(Array.from({ length: 6 }, () => ''));

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-input-otp--${size}`);
    if (this.rounded()) parts.push('wr-input-otp--rounded');
    if (this.disabled()) parts.push('wr-input-otp--disabled');
    else if (this.readonly()) parts.push('wr-input-otp--readonly');
    return parts.join(' ');
  });

  protected readonly cellType = computed<'password' | 'text'>(() => (this.mask() ? 'password' : 'text'));
  protected readonly cellInputMode = computed(() => (this.mode() === 'numeric' ? 'numeric' : 'text'));

  private readonly digitLabel = useI18nFormatter('inputOtp.digit', 'Digit {{index}}');
  private readonly characterLabel = useI18nFormatter('inputOtp.character', 'Character {{index}}');

  protected readonly cellRefs = viewChildren<ElementRef<HTMLInputElement>>('cell');

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('input-otp');
    // Resize the cell array whenever `length` changes — preserves existing
    // values, and tells the model about the ones it dropped.
    //
    // The write-back is the half that was missing. Shrinking `length` trimmed
    // the cells and left `value` holding the longer string: six boxes with
    // `123456` typed in, `length` set to 4, four boxes showing `1234` and a
    // form still submitting `123456` — a code the user could not see and had
    // no way to correct, since nothing resynced until the next keystroke. The
    // other effect cannot cover it: it tracks `value` alone and reads `length`
    // inside `untracked`, so a `length` change never re-runs it.
    effect(() => {
      const len = this.length();
      const current = untracked(() => this.cells());
      if (current.length === len) return;
      const next = Array.from({ length: len }, (_, i) => current[i] ?? '');
      this.cells.set(next);

      // ONLY when the resize threw characters away. Emitting on every resize
      // clobbers the first render — the array is sized before the `value`
      // effect has split an incoming code into it, so an empty `next` would
      // write `''` over the value the host just set.
      const dropped = current.slice(len).join('');
      if (dropped !== '') this.emitChange();
    });

    // Split an external `value` write back into cells (mirrors the old
    // writeValue). Skipped when the value is merely the echo of an in-cell
    // edit, so re-splitting can never shift or clobber what the user typed.
    effect(() => {
      // Coerce null/undefined to '' — a classic-forms binding can write null,
      // which the old `writeValue(v: string | null)` accepted too.
      const v = this.value() ?? '';
      untracked(() => {
        if (this.cells().join('') === v) return;
        const len = this.length();
        const raw = v.slice(0, len);
        const next = Array.from({ length: len }, (_, i) => this.sanitiseChar(raw[i] ?? ''));
        this.cells.set(next);
        // A value cut or normalised (fullwidth digits, a rejected character) is
        // written back, as the shrink case above does: the boxes must not show
        // another code than the form submits. The guard above ends the loop.
        const shown = next.join('');
        if (shown !== v) this.value.set(shown);
      });
    });
  }

  /**
   * Focus the strip — what Signal Forms calls to focus this control, from
   * `focusBoundControl()`. The host is a `role="group"` with no tab stop of its
   * own, so the call goes to a box: the first EMPTY one, where the next
   * character belongs, or the first box once the code is complete, its
   * character selected so a keystroke replaces it.
   */
  focus(options?: FocusOptions): void {
    const empty = this.cells().indexOf('');
    this.focusCell(empty === -1 ? 0 : empty, options);
  }

  // Template handlers

  protected onInput(event: Event, index: number): void {
    // An input method leaves its half-built reading in the box and only replaces
    // it on `compositionend`. Sanitising that intermediate text writes `''` back
    // into the field the IME is still composing in, which aborts the conversion
    // outright — so the box is left alone until the text is real.
    if ((event as InputEvent).isComposing) return;
    this.commitCell(event.target as HTMLInputElement, index, event as InputEvent);
  }

  /** @see onInput — this is where an IME's text finally arrives. */
  protected onCompositionEnd(event: CompositionEvent, index: number): void {
    this.commitCell(event.target as HTMLInputElement, index);
  }

  private commitCell(target: HTMLInputElement, index: number, event?: InputEvent): void {
    if (this.readonly()) {
      // A read-only input refuses typed characters on its own; this covers the
      // synthetic writes a script (or a spec) can still make.
      target.value = this.cells()[index] ?? '';
      return;
    }
    // An SMS or password-manager autofill writes the whole code into one box. A
    // keystroke into a filled box leaves at most two characters and carries one
    // of data.
    // A one-character replacement, a suggestion fixing a box, is a plain edit.
    const replacesMany = event?.inputType === 'insertReplacementText' && target.value.length > 1;
    if (target.value.length > 2 || (event?.data?.length ?? 0) > 1 || replacesMany) {
      const kept = this.spread(target.value);
      target.value = this.cells()[index] ?? '';
      if (kept) {
        afterNextRender(() => this.focusCell(Math.min(kept.length, this.length() - 1)), { injector: this.injector });
      }
      return;
    }
    // The character just typed is the one before the caret, not the last one in the
    // box: typing into a filled box puts the new character beside the old, and where
    // depends on the caret — WebKit put it in FRONT, so `slice(-1)` kept the old one.
    const caret = target.selectionStart;
    const typed = caret ? target.value.slice(caret - 1, caret) : target.value.slice(-1);
    const char = this.sanitiseChar(typed);
    target.value = char;
    this.update(index, char);
    if (char) this.focusCell(index + 1);
  }

  protected onKeyDown(event: KeyboardEvent, index: number): void {
    // Backspace and the arrows move the caret between boxes; while a conversion
    // is open they belong to the candidate window, and moving focus out of the
    // composing box discards it.
    if (wrIsComposing(event)) return;

    const target = event.target as HTMLInputElement;
    switch (this.inlineKey(event.key)) {
      case 'Backspace':
        if (this.readonly()) {
          // Backspace on an empty box is an EDIT (it clears the previous one),
          // so it goes; the pure navigation keys below stay.
          event.preventDefault();
          break;
        }
        if (target.value === '') {
          event.preventDefault();
          this.update(index - 1, '');
          this.focusCell(index - 1);
        }
        break;
      case 'ArrowLeft':
        event.preventDefault();
        this.focusCell(index - 1);
        break;
      case 'ArrowRight':
        event.preventDefault();
        this.focusCell(index + 1);
        break;
      case 'Home':
        event.preventDefault();
        this.focusCell(0);
        break;
      case 'End':
        event.preventDefault();
        this.focusCell(this.length() - 1);
        break;
    }
  }

  protected onPaste(event: ClipboardEvent): void {
    event.preventDefault();
    if (this.readonly()) return;
    const text = event.clipboardData?.getData('text') ?? '';
    const trimmed = this.spread(text);
    if (trimmed === null) return;
    // `afterNextRender`, not a straight call. `focusCell` ends in `select()`, and
    // under zoneless CD the DOM still holds the PREVIOUS value at this point —
    // change detection runs in a macrotask. So the selection was made over an
    // empty box and the caret ended up after the character instead of over it:
    // measured, the landing box read `3` with the selection at `1-1`. With
    // `maxlength="1"` and one character already in the box, the very next
    // keystroke was then refused, so a user who pasted a code and typed to
    // correct its last digit got nothing.
    //
    // Only the paste path needs this. Arrow keys move between boxes whose values
    // are not changing, so a synchronous select there is over settled DOM.
    afterNextRender(() => this.focusCell(Math.min(trimmed.length, this.length() - 1)), {
      injector: this.injector,
    });
  }

  /** Spread `text` over the boxes from the first, and return the characters kept, or `null` when none fit the mode. */
  private spread(text: string): string[] | null {
    const chars = [...text].map(c => this.sanitiseChar(c)).filter(c => c.length > 0);
    if (chars.length === 0) return null;
    const trimmed = chars.slice(0, this.length());
    this.cells.set(Array.from({ length: this.length() }, (_, i) => trimmed[i] ?? ''));
    this.emitChange();
    return trimmed;
  }

  /**
   * A click selects the box's character, the way Tab into it already does, so the
   * next keystroke replaces it. Left with the caret beside it, `maxlength="1"` made
   * the browser refuse the keystroke outright — the box kept its digit and nothing
   * said why. On `click` rather than `focus`, because the browser places the caret
   * at the pointer after focusing, which would undo a select made on focus.
   */
  protected onClick(event: MouseEvent): void {
    (event.target as HTMLInputElement).select();
  }

  protected onBlur(): void {
    this.touch.emit();
  }

  protected trackIndex(index: number): number {
    return index;
  }

  /**
   * A box's accessible name. It projects no text and carries no label of its own,
   * so this string IS the name a screen reader reads for it.
   *
   * Keyed off `mode`, not fixed: `sanitiseChar` passes any letter through in
   * `alphanumeric` and `text`, so the old literal announced "Digit 3" over a box
   * holding `A` — wrong in a way translating it would not have fixed.
   */
  protected cellLabel(index: number): string {
    const params = { index: index + 1 };
    return this.mode() === 'numeric' ? this.digitLabel(params) : this.characterLabel(params);
  }

  // Internals

  private update(index: number, char: string): void {
    if (index < 0 || index >= this.length()) return;
    const next = [...this.cells()];
    next[index] = char;
    this.cells.set(next);
    this.emitChange();
  }

  private emitChange(): void {
    const code = this.cells().join('');
    this.value.set(code);
    if (code.length === this.length() && code.split('').every(c => c.length === 1)) {
      this.completed.emit(code);
    }
  }

  private focusCell(i: number, options?: FocusOptions): void {
    if (i < 0 || i >= this.length()) return;
    const el = this.cellRefs()[i]?.nativeElement;
    if (!el) return;
    el.focus(options);
    el.select();
  }

  /** Drop a character that doesn't match the configured mode. */
  private sanitiseChar(c: string): string {
    if (!c) return '';
    // An IME writes fullwidth digits, which `\d` does not match.
    const one = String.fromCodePoint(c.codePointAt(0)!).replace(/[\uff10-\uff19]/, d =>
      String(d.charCodeAt(0) - 0xff10)
    );
    switch (this.mode()) {
      case 'numeric':
        return /\d/.test(one) ? one : '';
      case 'alphanumeric':
        return /[a-zA-Z0-9]/.test(one) ? one : '';
      case 'text':
      default:
        return one;
    }
  }

  /**
   * The key as the strip SEES it.
   *
   * The boxes run along the inline axis, so under `dir="rtl"` the box to the
   * visual right of the caret is the PREVIOUS one. Home/End stay semantic (first
   * and last box), and Backspace is not a direction at all.
   */
  private inlineKey(key: string): string {
    if (this.dir?.value !== 'rtl') return key;
    if (key === 'ArrowRight') return 'ArrowLeft';
    if (key === 'ArrowLeft') return 'ArrowRight';
    return key;
  }
}
