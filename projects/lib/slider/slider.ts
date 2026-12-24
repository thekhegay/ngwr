/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import type { ElementRef } from '@angular/core';
import {
  Component,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { WR_FORM_FIELD, useFormFieldAria } from 'ngwr/form';
import { useI18nText } from 'ngwr/i18n';
import { wrClamp, wrRound, wrCheckStyles } from 'ngwr/utils';

import type { WrSliderMark, WrSliderSize, WrSliderValue } from './types';

/** Trim float drift from step calculations. */

/**
 * Numeric slider with optional dual-thumb range mode.
 *
 * A signal-forms native control: it implements `FormValueControl<WrSliderValue>`,
 * so `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone. The value
 * shape depends on `range`: `number` (default) or `[number, number]` when
 * `range="true"`.
 *
 * Keyboard: ← / → adjust by `step`; ↑ / ↓ same; Shift+arrow by `step × 10`;
 * Home / End jump to min / max; PageUp / PageDown by `step × 10`.
 * With `snapToMarks` every one of those keys moves one mark instead, and
 * Home / End land on the first and the last mark.
 *
 * Reading direction: the arrows follow the VISUAL track, so under `dir="rtl"`
 * → moves toward the lower end and ← toward the higher one, and a drag reads
 * its ratio from the right edge. ↑ / ↓, PageUp / PageDown and Home / End are
 * unchanged — they name a value, not a side of the screen.
 *
 * `orientation="vertical"` runs the track from the bottom (min) to the top
 * (max). → then raises the value like ↑ and ← lowers it like ↓, in both
 * reading directions.
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-slider [formField]="form.volume" min="0" max="100" step="5" />
 *
 * <!-- standalone two-way binding -->
 * <wr-slider [(value)]="range" range min="0" max="1000" step="10" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/slider
 */
@Component({
  selector: 'wr-slider',
  templateUrl: './slider.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-slider', '[class]': 'classes()', '(focusout)': 'onFocusOut($event)' },
})
export class WrSlider implements FormValueControl<WrSliderValue> {
  // Typed `WrSliderValue | undefined` (not `number`) to satisfy the reserved
  // `FormUiControl` min/max slots, which are keyed to the control's value type.
  // The transform still coerces to a plain number, so the bounds stay numeric
  // at runtime; `minValue`/`maxValue` narrow them back for arithmetic.
  /** Lower bound. @default 0 */
  readonly min = input<WrSliderValue | undefined>(0, { transform: (v: unknown): number => coerceNumberProperty(v, 0) });
  /** Upper bound. @default 100 */
  readonly max = input<WrSliderValue | undefined>(100, {
    transform: (v: unknown): number => coerceNumberProperty(v, 100),
  });

  /** Resolved numeric lower bound for internal arithmetic. */
  private readonly minValue = computed(() => {
    const m = this.min();
    return typeof m === 'number' ? m : 0;
  });
  /** Resolved numeric upper bound for internal arithmetic. */
  private readonly maxValue = computed(() => {
    const m = this.max();
    return typeof m === 'number' ? m : 100;
  });

  /** Step size for keyboard and drag. @default 1 */
  readonly step = input(1, { transform: (v: unknown): number => Math.max(0.0001, coerceNumberProperty(v, 1)) });
  /** Render two thumbs and emit `[low, high]`. @default false */
  readonly range = input(false, { transform: coerceBooleanProperty });
  /**
   * Disable interaction. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse value changes while the thumbs stay focusable and the value still
   * submits. Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * The thumbs keep their tab stop and keep announcing their value — arrow keys,
   * Home / End and the pointer simply move nothing — which is the whole
   * difference from `disabled`, where they would leave the tab order entirely.
   * Mirrored as `aria-readonly`, which role `slider` supports.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });
  /** Render the current value below the track. @default true */
  readonly showValue = input(true, { transform: coerceBooleanProperty });

  /**
   * Maps a value to the text of the value label, and to `aria-valuetext` on
   * the thumb, so a screen reader hears what the label shows. In range mode
   * each end is mapped on its own. Unset, the label prints the number and the
   * thumb announces `aria-valuenow`.
   *
   * @example
   * ```html
   * <wr-slider [max]="24" [labelWith]="hour" [(value)]="start" />
   * ```
   */
  readonly labelWith = input<(value: number) => string>();

  /**
   * Stops drawn on the track: a tick at each `value`, and its `label` under the
   * track when it has one. A mark outside `[min, max]` is not drawn. The thumb
   * announces the label of the mark it stands on as `aria-valuetext`, ahead of
   * `labelWith`.
   *
   * @example
   * ```html
   * <wr-slider [marks]="[{ value: 0, label: 'Low' }, { value: 50 }, { value: 100, label: 'High' }]" />
   * ```
   */
  readonly marks = input<readonly WrSliderMark[]>([]);

  /**
   * Restrict the value to the marks: a drag lands on the nearest one and the
   * keyboard moves from mark to mark, whatever `step` says. Without marks it
   * does nothing.
   *
   * @default false
   */
  readonly snapToMarks = input(false, { transform: coerceBooleanProperty });

  /**
   * Axis of the track. `vertical` runs from the bottom (min) to the top (max),
   * as tall as `--wr-slider-vertical-height`, with the value and the marks'
   * labels beside it.
   *
   * @default 'horizontal'
   */
  readonly orientation = input<'horizontal' | 'vertical'>('horizontal');

  /**
   * Control size: the track's thickness, the thumb, the marks and both kinds
   * of label text.
   *
   * @default 'md'
   */
  readonly size = input<WrSliderSize>('md');

  /**
   * Accessible name of the thumb — the single one, or the LOWER one in range
   * mode. Falls back to `slider.label` / `slider.lower`.
   */
  readonly ariaLabel = input<string | null>(null);

  /** Accessible name of the upper thumb in range mode. Falls back to `slider.upper`. */
  readonly upperLabel = input<string | null>(null);

  /**
   * A thumb projects no text, so these ARE the accessible names — and they were
   * hard-coded English with no key behind them, so every slider on a page
   * announced the same untranslated "Value" whatever it controlled.
   *
   * Range mode reads `ariaLabel` as the LOWER end rather than as the whole
   * control: a name given once must land on something, and naming both thumbs
   * the same thing would read two different values under one name.
   */
  private readonly singleLabel = useI18nText(this.ariaLabel, 'slider.label', 'Value');
  private readonly lowerLabel = useI18nText(this.ariaLabel, 'slider.lower', 'Lower value');
  protected readonly resolvedUpperLabel = useI18nText(this.upperLabel, 'slider.upper', 'Upper value');
  protected readonly resolvedLowLabel = computed(() => (this.range() ? this.lowerLabel() : this.singleLabel()));

  private readonly field = inject(WR_FORM_FIELD, { optional: true });

  /**
   * Id the surrounding `<wr-form-field>`'s `<label for>` points at, put on the
   * single thumb — the LOWER one in range mode, the same end `ariaLabel` names.
   *
   * The field renders its label before it can see what was projected into it, so
   * the id travels the other way and the control adopts it, exactly as
   * `[wrInput]` does. Without this the `for` named an element that was nowhere
   * in the document: clicking the label did nothing, and the field's own text
   * reached the thumb through no path at all.
   *
   * It lands on the THUMB rather than on the host because only a labelable
   * element can be a label's target, and `<wr-slider>` is not one — a `for`
   * pointing at the host would resolve and still name nothing. The thumb is a
   * real `<button>`, so it is.
   *
   * What this does NOT change is the thumb's name: an `aria-label` outranks a
   * `<label>` in the accname order, and the thumb keeps its own because the
   * field cannot promise it has one to give — `<wr-form-field>` renders a label
   * only when `label` is set, and a slider that traded a generic name for no
   * name would be the worse bug. Set `[ariaLabel]` to the field's label where
   * the two should read alike.
   */
  protected readonly thumbId = computed(() => this.field?.controlId() ?? null);

  /**
   * The field's error message, wired to the thumb the same way `wrInput` wires it
   * to its native element.
   *
   * Without this the messages `<wr-form-field>` renders are visible and nothing
   * else: a screen reader on the thumb never learns the field is invalid, nor
   * what the message says. `aria-invalid` is keyed on the message EXISTING rather
   * than on `errorKeys()`, because the field only publishes an id once it is
   * showing something — announcing "invalid" while pointing at nothing is worse
   * than staying quiet.
   */
  // Through the shared helper, not a local pair: the hint is described by
  // `hintId`, which only `useFormFieldAria()` composes, and `aria-invalid` keys
  // on the error COUNT rather than on "something is described". Hand-rolled here,
  // these three announced the error and never the hint — and `<input wrInput>` is
  // the control the report was filed against.
  private readonly fieldAria = useFormFieldAria();
  protected readonly describedBy = this.fieldAria.describedBy;

  /**
   * The field's own label, when it renders one — `null` otherwise, and `null`
   * when `[ariaLabel]` was set deliberately.
   *
   * `aria-label` outranks a `<label for>` in the accname order, so without this
   * every slider in a form announced the generic `slider.value` default: three
   * sliders under three different labels, all called "Value". Nothing catches
   * it — the control HAS a name, so axe is satisfied — and it fails WCAG 2.5.3,
   * where the visible label has to be IN the accessible name.
   *
   * SINGLE thumb only, and deliberately: a range has two, and pointing both at
   * one label would name them identically, which is worse than the generic
   * pair they carry now. Naming a range's thumbs after their field needs
   * `aria-labelledby` to carry two ids — the field's and a hidden one per thumb
   * — which is more machinery than this is worth until someone asks for it.
   */
  protected readonly labelledBy = computed(() =>
    this.ariaLabel() || this.range() ? null : this.fieldAria.labelledBy()
  );

  /** `null` once `aria-labelledby` is carrying the name — see {@link labelledBy}. */
  protected readonly lowNameLabel = computed(() => (this.labelledBy() ? null : this.resolvedLowLabel()));
  protected readonly ariaInvalid = this.fieldAria.ariaInvalid;

  /**
   * Current value. Bound by `[formField]`, or two-way via `[(value)]`. Shape
   * follows `range`: a plain `number`, or `[low, high]` in range mode.
   */
  readonly value = model<WrSliderValue>(0);

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  protected readonly low = signal(0);
  /**
   * The high thumb's cell. Its literal default stands in for `maxValue()`,
   * which cannot be read at field-initialisation time — see `highSeeded` and
   * the constructor effect.
   */
  protected readonly high = signal(100);

  /**
   * Whether `high` has ever been told a real value by the model.
   *
   * `<wr-slider range [min]="200" [max]="300" />` binds no value, so the model
   * holds its own scalar default and the tuple branch below never runs: `high`
   * kept the literal 100, which is not inside every `[min, max]`. The thumb
   * rendered off the track and the first interaction committed `[low, 100]` —
   * a value the slider itself calls out of range.
   */
  private highSeeded = false;

  protected readonly track = viewChild.required<ElementRef<HTMLElement>>('track');
  private readonly lowThumb = viewChild.required<ElementRef<HTMLButtonElement>>('lowThumb');

  /**
   * Ambient reading direction. Optional so a bare `TestBed` — or any consumer
   * that never set a direction — needs no provider; `Directionality` is
   * root-provided, so `null` only ever means "nobody asked", which is LTR.
   *
   * Nothing caches a direction-derived value: the thumbs are painted with
   * `inset-inline-start`, so the track mirrors from CSS alone, and `isRtl()` is
   * read inside the event handlers. A runtime flip therefore needs no
   * subscription to `Directionality.change`.
   */
  private readonly dir = inject(Directionality, { optional: true });

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-slider--${size}`);
    if (this.range()) parts.push('wr-slider--range');
    if (this.vertical()) parts.push('wr-slider--vertical');
    if (this.disabled()) parts.push('wr-slider--disabled');
    else if (this.readonly()) parts.push('wr-slider--readonly');
    return parts.join(' ');
  });

  protected readonly vertical = computed(() => this.orientation() === 'vertical');

  protected readonly lowPercent = computed(() => this.percentOf(this.low()));
  protected readonly highPercent = computed(() => this.percentOf(this.high()));

  /** Offset of the fill from the track's START edge — the left one in LTR, the right one in RTL. */
  protected readonly fillStart = computed(() => (this.range() ? this.lowPercent() : 0));
  protected readonly fillWidth = computed(() =>
    this.range() ? this.highPercent() - this.lowPercent() : this.lowPercent()
  );

  /** The marks inside the bounds, in value order: what is drawn and what `snapToMarks` walks. */
  protected readonly visibleMarks = computed(() =>
    this.marks()
      .filter(mark => mark.value >= this.minValue() && mark.value <= this.maxValue())
      .sort((a, b) => a.value - b.value)
      .map(mark => ({ ...mark, percent: this.percentOf(mark.value) }))
  );
  protected readonly labelledMarks = computed(() => this.visibleMarks().filter(mark => !!mark.label));

  private readonly snapping = computed(() => this.snapToMarks() && this.visibleMarks().length > 0);

  /**
   * `aria-valuetext` of the lower thumb: the label of the mark it stands on,
   * else `labelWith`, else `null` so the number announces as is.
   */
  protected readonly lowText = computed<string | null>(() => this.textOf(this.low()));
  /** `aria-valuetext` of the upper thumb, see {@link lowText}. */
  protected readonly highText = computed<string | null>(() => this.textOf(this.high()));

  /** Where the value label sits along a vertical track: beside the thumb, or midway between two. */
  protected readonly labelPercent = computed(() =>
    this.range() ? (this.lowPercent() + this.highPercent()) / 2 : this.lowPercent()
  );

  protected readonly label = computed(() => {
    const low = this.lowText() ?? `${this.low()}`;
    return this.range() ? `${low} – ${this.highText() ?? this.high()}` : low;
  });

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('slider');
    // Keep the internal thumbs in sync with external writes to `value`
    // (the old `writeValue`): split the tuple / clamp into the low & high cells.
    // The cells are clamped and the MODEL IS NOT TOUCHED, and the asymmetry is
    // deliberate. A thumb cannot render outside its own track, so the display
    // has no choice — but writing that clamp back into `value` would erase the
    // error it represents: under `[formField]` the bounds reach this component
    // only through the schema's `min()` / `max()` rules (binding `[min]` beside
    // `[formField]` is an NG8022 compile error), so the write-back deleted the
    // out-of-range value those rules exist to report, and marked a pristine
    // form dirty on first paint besides. The first real interaction emits an
    // in-range number through `emitChange` and the two agree from then on.
    effect(() => {
      const v = this.value();

      if (Array.isArray(v)) {
        const tuple = v as readonly [number, number];
        const a = this.clampToBounds(tuple[0]);
        const b = this.clampToBounds(tuple[1]);
        // ORDERED, and only for the display — the same asymmetry as the clamp
        // above, for the same reason. An external `[80, 20]` used to seed
        // `low = 80` and `high = 20`, which made each thumb report an
        // `aria-valuenow` outside its OWN `aria-valuemin`/`aria-valuemax` (the
        // two bound each other), and left the fill with a start and no width,
        // so a range that is real simply vanished.
        //
        // This does not contradict the recorded contract that an edit to one
        // end is never reordered: that one is scoped to "while the user is
        // still on it", and ordering settles when the interaction ends. An
        // external write IS the end — there is no interaction in progress.
        const lo = Math.min(a, b);
        const hi = Math.max(a, b);
        this.low.set(lo);
        this.high.set(hi);
        this.highSeeded = true;
        return;
      }

      if (v == null) {
        // A classic form `reset()` writes null: show the bounds, leave the model be.
        this.low.set(this.minValue());
        this.high.set(this.maxValue());
        this.highSeeded = true;
        return;
      }

      if (typeof v !== 'number') return;
      const lo = this.clampToBounds(v);
      this.low.set(lo);

      if (!this.range()) return;

      // Range mode holding a scalar: the high thumb has never been told
      // anything, and its literal default is not inside every `[min, max]`.
      // Seed it at the top of the range — which is what the 100 meant back when
      // the bounds were 0–100. The MODEL is left alone here too; the shape it
      // holds is the consumer's business until they move a thumb.
      this.high.set(this.highSeeded ? this.clampToBounds(untracked(this.high)) : this.maxValue());
      this.highSeeded = true;
    });
  }

  /**
   * Focus the slider — what Signal Forms calls to focus this control, from
   * `focusBoundControl()`. The host carries no tab stop, so the call goes to
   * the thumb, and in range mode to the LOWER one: the first in the tab order,
   * and the one that carries the field's id and error description.
   */
  focus(options?: FocusOptions): void {
    this.lowThumb().nativeElement.focus(options);
  }

  // Interaction

  protected onPointerDown(event: PointerEvent, thumb: 'low' | 'high'): void {
    // Two thumbs on one value: the first move says which of them goes.
    if (this.range() && this.low() === this.high()) this.startDrag(event, thumb, true);
    // The tap areas of two close thumbs overlap, and the one on top takes every press.
    else this.startDrag(event, this.nearestThumb(event, thumb));
  }

  protected onTrackPointerDown(event: PointerEvent): void {
    if (this.disabled() || this.readonly() || !this.isPrimaryPress(event)) return;
    if ((event.target as HTMLElement).closest('.wr-slider__thumb')) return;
    this.startDrag(event, this.nearestThumb(event, 'low'));
  }

  private thumbElement(thumb: 'low' | 'high'): HTMLElement | null {
    return this.track().nativeElement.querySelector<HTMLElement>(`.wr-slider__thumb--${thumb}`);
  }

  /** Primary button of the primary pointer: a right-click or a second finger starts nothing. */
  private isPrimaryPress(event: PointerEvent): boolean {
    return event.button === 0 && event.isPrimary !== false;
  }

  /** `undecided`: `thumb` holds the focus, and the direction of the first move picks the one to drag. */
  private startDrag(event: PointerEvent, thumb: 'low' | 'high', undecided = false): void {
    const target = this.thumbElement(thumb);
    if (!target || this.disabled() || this.readonly() || !this.isPrimaryPress(event)) return;
    event.preventDefault();
    target.setPointerCapture?.(event.pointerId);
    // `preventDefault` above also suppresses the default focus, so the arrows
    // did nothing after a mouse drag until the thumb was found again with Tab.
    target.focus();

    const pressed = this.valueAt(event);
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== event.pointerId) return;
      if (this.disabled() || this.readonly()) return;
      if (undecided) {
        const moved = this.valueAt(e) - pressed;
        if (!moved) return;
        undecided = false;
        thumb = moved < 0 ? 'low' : 'high';
        this.thumbElement(thumb)?.focus();
      }
      this.updateFromEvent(e, thumb);
    };
    const cleanup = (e: PointerEvent): void => {
      if (e.pointerId !== event.pointerId) return;
      target.releasePointerCapture?.(e.pointerId);
      target.removeEventListener('pointermove', move);
      target.removeEventListener('pointerup', cleanup);
      target.removeEventListener('pointercancel', cleanup);
      this.touch.emit();
    };

    target.addEventListener('pointermove', move);
    target.addEventListener('pointerup', cleanup);
    // `pointercancel` is never followed by a `pointerup`, so without this the
    // move listener outlived the drag: the thumb kept following a pointer that
    // was merely hovering over it, with no button held.
    target.addEventListener('pointercancel', cleanup);
    if (!undecided) this.updateFromEvent(event, thumb);
  }

  protected onKey(event: KeyboardEvent, thumb: 'low' | 'high'): void {
    if (this.disabled() || this.readonly()) return;
    // Alt, Ctrl and Meta with an arrow belong to the browser (history, tab and word jumps).
    if (event.key.startsWith('Arrow') && (event.altKey || event.ctrlKey || event.metaKey)) return;
    const big = event.shiftKey || event.key === 'PageUp' || event.key === 'PageDown' ? 10 : 1;
    const delta = this.step() * big;
    const current = thumb === 'low' ? this.low() : this.high();
    // The horizontal arrows name a SIDE of the track, so they follow the
    // reading direction; every other key names a value and does not. A
    // vertical track has no inline side to name.
    const inline = this.isRtl() && !this.vertical() ? -1 : 1;
    let direction = 0;
    let next: number | null = null;

    switch (event.key) {
      case 'ArrowRight':
        direction = inline;
        break;
      case 'ArrowLeft':
        direction = -inline;
        break;
      case 'ArrowUp':
      case 'PageUp':
        direction = 1;
        break;
      case 'ArrowDown':
      case 'PageDown':
        direction = -1;
        break;
      case 'Home':
        next = this.minValue();
        break;
      case 'End':
        next = this.maxValue();
        break;
    }

    if (direction) next = this.snapping() ? this.adjacentMark(current, direction) : current + direction * delta;
    if (next === null) return;
    event.preventDefault();
    this.setThumb(thumb, next);
    this.emitChange();
    this.touch.emit();
  }

  /**
   * A bound field learns it may show its validation copy from `touch`, and
   * pointer-up plus a value-changing keypress cannot be the only sources: a
   * slider tabbed into and out of without an arrow press left the field
   * untouched forever — which is exactly the case `touched` exists for, and
   * what this output has always documented itself as doing. `wr-knob` and
   * `wr-rating` bind `(blur)` on the one element they own; this component has
   * two thumbs, so it listens for the bubbling `focusout` on its host instead
   * — and ignores the one that only moves focus from one thumb to the other.
   */
  protected onFocusOut(event: FocusEvent): void {
    if (this.track().nativeElement.contains(event.relatedTarget as Node | null)) return;
    this.touch.emit();
  }

  // Internals

  private isRtl(): boolean {
    return this.dir?.value === 'rtl';
  }

  /**
   * The value under a pointer, measured along the track's INLINE axis, or up
   * from its bottom edge when vertical.
   *
   * The offset is taken from whichever edge the track starts at — the left one
   * in LTR, the right one in RTL — so the whole component needs the direction
   * in exactly one place. Measuring from `rect.left` regardless would read 0 at
   * the visual maximum of a mirrored track.
   */
  private valueAt(event: PointerEvent): number {
    const rect = this.track().nativeElement.getBoundingClientRect();
    const inline = this.isRtl() ? rect.right - event.clientX : event.clientX - rect.left;
    const ratio = wrClamp(this.vertical() ? (rect.bottom - event.clientY) / rect.height : inline / rect.width, 0, 1);
    return this.minValue() + ratio * (this.maxValue() - this.minValue());
  }

  private updateFromEvent(event: PointerEvent, thumb: 'low' | 'high'): void {
    this.setThumb(thumb, this.valueAt(event));
    this.emitChange();
  }

  /**
   * Which thumb a press grabs: the one nearest the pointer ON SCREEN, or
   * `pressed` when both are as near.
   *
   * Value distance is the same thing as visual distance once {@link valueAt}
   * has mirrored the ratio — in RTL the low thumb is the RIGHT one, and a click
   * near the right edge lands close to `low` in value space too.
   */
  private nearestThumb(event: PointerEvent, pressed: 'low' | 'high'): 'low' | 'high' {
    if (!this.range()) return 'low';
    const raw = this.valueAt(event);
    // On one value both are as near, and only one of them can go to that side.
    if (this.low() === this.high() && raw !== this.low()) return raw < this.low() ? 'low' : 'high';
    const closer = Math.abs(raw - this.high()) - Math.abs(raw - this.low());
    if (closer > 0) return 'low';
    return closer < 0 ? 'high' : pressed;
  }

  private setThumb(thumb: 'low' | 'high', raw: number): void {
    const stepped = this.snap(raw);
    if (thumb === 'low') {
      const next = this.range() ? Math.min(stepped, this.high()) : stepped;
      this.low.set(next);
    } else {
      this.high.set(Math.max(stepped, this.low()));
    }
  }

  private snap(value: number): number {
    if (this.snapping()) return this.nearestMark(value);
    const stepped = Math.round((value - this.minValue()) / this.step()) * this.step() + this.minValue();
    return this.clampToBounds(wrRound(stepped, 6));
  }

  private nearestMark(value: number): number {
    return this.visibleMarks().reduce((best, mark) =>
      Math.abs(mark.value - value) < Math.abs(best.value - value) ? mark : best
    ).value;
  }

  /** The next mark above or below `value`; `value` itself when there is none, which `snap` then settles. */
  private adjacentMark(value: number, direction: number): number {
    const marks = this.visibleMarks();
    const next = direction > 0 ? marks.find(mark => mark.value > value) : marks.findLast(mark => mark.value < value);
    return next?.value ?? value;
  }

  private textOf(value: number): string | null {
    const mark = this.labelledMarks().find(({ value: at }) => at === value);
    return mark?.label ?? this.labelWith()?.(value) ?? null;
  }

  protected isActiveMark(value: number): boolean {
    return this.range() ? value >= this.low() && value <= this.high() : value <= this.low();
  }

  private clampToBounds(v: number): number {
    return wrClamp(v, this.minValue(), this.maxValue());
  }

  private percentOf(v: number): number {
    const span = this.maxValue() - this.minValue();
    if (span <= 0) return 0;
    return ((v - this.minValue()) / span) * 100;
  }

  private emitChange(): void {
    const value: WrSliderValue = this.range() ? [this.low(), this.high()] : this.low();
    this.value.set(value);
  }
}
