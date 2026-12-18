/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { InputModalityDetector } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { DecimalPipe, isPlatformBrowser } from '@angular/common';
import {
  Component,
  type ElementRef,
  HostAttributeToken,
  PLATFORM_ID,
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
import { wrReadI18nText, useI18nFormatter } from 'ngwr/i18n';
import { WrPopover } from 'ngwr/popover';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { wrClamp, wrCheckStyles } from 'ngwr/utils';

import {
  formatColor,
  wrHsvToRgb,
  parseColor,
  wrParseHex,
  wrRgbToHsl,
  wrRgbToHsv,
  wrToHex,
  type WrHsl,
  type WrRgb,
} from './color';
import type { WrColorFormat, WrColorPickerSize, WrColorPickerSwatch } from './types';

type Tab = 'hex' | 'rgb' | 'hsl';

type Edges = 'sv' | 'hue' | 'alpha';

/** Arrow step, in each surface's own unit: degrees of hue, percent everywhere else. */
const KEY_STEP = 1;
const KEY_STEP_COARSE = 10;

/** Whether a hex string carries its own alpha (`#rgba` or `#rrggbbaa`). */
function hasAlphaDigits(hex: string): boolean {
  const digits = hex.trim().replace(/^#/, '').length;
  return digits === 4 || digits === 8;
}

/** The hex with its alpha digits dropped at full opacity, where they say nothing. */
function fieldHex(rgb: WrRgb, withAlpha: boolean): string {
  const hex = wrToHex(rgb, withAlpha);
  return withAlpha && hex.endsWith('ff') ? hex.slice(0, 7) : hex;
}

/**
 * Inline colour picker — HSV canvas, hue slider, optional alpha slider, HEX
 * input.
 *
 * A signal-forms native control: it implements `FormValueControl<string>`, so
 * `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone. Output is
 * always a hex string.
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-color-picker [formField]="form.brandColor" />
 *
 * <!-- standalone two-way binding -->
 * <wr-color-picker [(value)]="brandColor" [alpha]="false" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/color-picker
 */
@Component({
  selector: 'wr-color-picker',
  templateUrl: './color-picker.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-color-picker',
    '[class]': 'classes()',
    // `role="group"` so the field's label has somewhere to land: the picker is
    // a composite with no single element carrying its semantics, and its parts
    // name themselves — "Saturation and brightness", "Hue", "Opacity". Two
    // colour fields on one form announced the same three names twice, with
    // nothing saying which colour either belonged to. Same call `wr-transfer`
    // makes one directory over, for the same reason.
    role: 'group',
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-label]': 'hostAriaLabel()',
    '[style.--wr-color-picker-hue]': 'hueCss()',
    '[style.--wr-color-picker-color]': 'opaqueCss()',
  },
  // The picker is the control a `<wr-form-field>` wraps; the `<wr-segmented>` tab
  // strip in its own template is a part, not a control. Without this shield the
  // tab strip found the field's token and announced the colour field's error as
  // its own — which is why `fieldAria` below reads the field with `skipSelf`.
  providers: [{ provide: WR_FORM_FIELD, useValue: null }],
  imports: [DecimalPipe, WrPopover, WrSegmented],
})
export class WrColorPicker implements FormValueControl<string> {
  /** Render the alpha slider and emit 8-digit hex / `rgba()`. @default true */
  readonly alpha = input(true, { transform: coerceBooleanProperty });

  /** Disable interaction. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse changes while every surface stays focusable and the colour still
   * submits. Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * The two sliders keep their tab stop and keep announcing `aria-valuenow` —
   * they simply do not move — the hex / channel fields take the native
   * `readonly` attribute, and the swatches go inert. Switching TABS still works:
   * that changes which notation is displayed, not the colour. `aria-readonly` is
   * mirrored on the sliders, which support it; the saturation surface is a
   * `role="group"`, which does not, so it carries nothing.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /** The surrounding `<wr-form-field>`'s error state. @internal */
  protected readonly fieldAria = useFormFieldAria({ skipSelf: true });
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
   * Accessible name of the picker, for one with no visible label. An
   * `aria-labelledby` on the element wins over it, and it wins over the label
   * of a surrounding `<wr-form-field>`.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * Format the control writes into `value`. See {@link WrColorFormat} — all
   * three are accepted on the way in whichever one is set. @default 'hex'
   */
  readonly format = input<WrColorFormat>('hex');

  /**
   * Preset hex colours rendered as a clickable row beneath the inputs. Empty =
   * no row. An entry is a colour string, or `{ value, label }` to give its
   * button a name: a bare string announces itself, `#3366ff`.
   *
   * @default []
   */
  readonly swatches = input<readonly WrColorPickerSwatch[]>([]);

  /** The presets, each with the name its button announces. */
  protected readonly presets = computed(() =>
    this.swatches().map(swatch =>
      typeof swatch === 'string' ? { value: swatch, label: swatch, named: false } : { ...swatch, named: true }
    )
  );

  /**
   * The swatch the picker's one tooltip is for, and its name. A bare string has
   * none: its value is already its accessible name and a tooltip would only
   * repeat it. `aria-describedby` lands on the tooltip's hidden host, so the
   * button keeps `aria-label` as its only name and nothing is read twice.
   */
  protected readonly tip = signal<{ readonly el: HTMLElement; readonly text: string } | null>(null);
  private readonly swatchRow = viewChild<ElementRef<HTMLElement>>('swatchRow');
  private readonly modality = inject(InputModalityDetector);
  private readonly platformId = inject(PLATFORM_ID);

  /**
   * Panel size: its width, padding, the saturation surface and the thumbs. The
   * preset buttons follow the width. The format tabs and the channel fields
   * keep their size.
   *
   * @default 'md'
   */
  readonly size = input<WrColorPickerSize>('md');

  /** The selected colour as a string. Bound by `[formField]`, or two-way via `[(value)]`. */
  readonly value = model<string>('');

  /** Emitted on blur so a bound field can mark itself touched. */
  readonly touch = output<void>();

  // Source of truth: HSV + alpha

  protected readonly h = signal(0);
  protected readonly s = signal(0);
  protected readonly v = signal(0);
  protected readonly a = signal(1);

  // Derived values

  /** RGB view of the current colour, computed lazily. */
  protected readonly rgb = computed<WrRgb>(() => wrHsvToRgb({ h: this.h(), s: this.s(), v: this.v(), a: this.a() }));

  /** Canonical hex, whatever `format` emits. */
  protected readonly hex = computed(() => wrToHex(this.rgb(), this.alpha()));

  /** What the HEX field prints: the alpha digits only when the colour is not opaque. */
  protected readonly hexField = computed(() => fieldHex(this.rgb(), this.alpha()));

  /** The colour as the consumer asked for it; this is what `value` receives. */
  protected readonly formatted = computed(() => formatColor(this.rgb(), this.format(), this.alpha()));

  /** SV canvas background colour (full-saturation hue). */
  protected readonly hueCss = computed(() => `hsl(${this.h()}, 100%, 50%)`);

  /**
   * The current colour at full opacity, the far end of the alpha slider's ramp.
   * A whole colour rather than a channel list, so the stylesheet fades it with
   * `transparent` instead of splicing channels into `rgba()`.
   */
  protected readonly opaqueCss = computed(() => {
    const { r, g, b } = this.rgb();
    return `rgb(${r} ${g} ${b})`;
  });

  /**
   * Ambient reading direction, for the two SLIDERS only — see `updateFromEvent`
   * for why the SV canvas is not in that set.
   *
   * Optional so a bare `TestBed` — or any consumer that never set a direction —
   * needs no provider; `Directionality` is root-provided, so `null` only ever
   * means "nobody asked", which is LTR. Read inside the handlers rather than
   * cached: the thumbs are placed with `inset-inline-start`, so the tracks mirror
   * from CSS alone and a runtime flip needs no subscription to
   * `Directionality.change`.
   */
  private readonly dir = inject(Directionality, { optional: true });

  /** Thumb positions in % for each surface. */
  protected readonly svThumbX = computed(() => this.s() * 100);
  protected readonly svThumbY = computed(() => (1 - this.v()) * 100);
  protected readonly hueThumbX = computed(() => (this.h() / 360) * 100);
  protected readonly alphaThumbX = computed(() => this.a() * 100);

  /** Mirror of the canonical hex, edited by the user via the input field. */
  protected readonly hexInput = signal('');

  /** Active tab in the input switcher. */
  protected readonly activeTab = signal<Tab>('hex');

  /**
   * The HSL last typed into the HSL boxes, with the value it produced.
   *
   * HSL read back off a colour has no hue at grey and no saturation at black or
   * white, so the boxes re-derived after `L` = 0 came back `0, 0, 0`, and the next
   * keystroke built on that: retyping the lightness turned any colour grey for
   * good. Kept only while `value` is still the one it produced — a drag, a swatch
   * or an outside write reads the colour again.
   */
  private readonly typedHsl = signal<{ readonly hsl: WrHsl; readonly value: string } | null>(null);

  /** HSL view of the current colour, computed lazily — see {@link typedHsl}. */
  protected readonly hslView = computed<WrHsl>(() => {
    const typed = this.typedHsl();
    if (typed?.value === this.value()) return typed.hsl;
    // The hue the surfaces hold, not the one RGB reports — which is 0 at every grey.
    return { ...wrRgbToHsl(this.rgb()), h: this.h() };
  });

  /** Alpha as integer percent — the numeric tabs and the alpha slider's `aria-valuenow`. */
  protected readonly alphaPercent = computed(() => Math.round(this.a() * 100));

  /** Hue in whole degrees, for the hue slider's `aria-valuenow`. */
  protected readonly hueValue = computed(() => Math.round(this.h()));

  private readonly areaLabel = useI18nFormatter(
    'colorPicker.area',
    'Saturation and brightness, {{saturation}}% and {{brightness}}%'
  );

  /** Name of the SV surface, carrying the two values a `role="group"` cannot. */
  protected readonly resolvedAreaLabel = computed(() =>
    this.areaLabel({ saturation: Math.round(this.s() * 100), brightness: Math.round(this.v() * 100) })
  );

  protected readonly resolvedHueLabel = wrReadI18nText('colorPicker.hue', 'Hue');
  protected readonly resolvedAlphaLabel = wrReadI18nText('colorPicker.alpha', 'Opacity');

  /**
   * Every visible word in this component that is not a slider name.
   *
   * The format strip and the nine channel captions were literals — three in
   * TypeScript, the rest in the template — beside a `colorPicker` catalog
   * section that already existed and held the slider names. So the section was
   * there and these had simply not been put in it, which is why a fully Russian
   * picker still read `HEX RGB HSL` over `R G B`. Each caption is one string
   * INCLUDING its `%`, because a locale that spaces the sign differently has to
   * move the letter and the sign together.
   *
   * Signals, not strings: they follow a locale switch, and a catalog that lands
   * a microtask after the first change-detection pass.
   */
  protected readonly channelHexLabel = wrReadI18nText('colorPicker.channelHex', 'HEX');
  protected readonly channelRedLabel = wrReadI18nText('colorPicker.channelRed', 'R');
  protected readonly channelGreenLabel = wrReadI18nText('colorPicker.channelGreen', 'G');
  protected readonly channelBlueLabel = wrReadI18nText('colorPicker.channelBlue', 'B');
  protected readonly channelHueLabel = wrReadI18nText('colorPicker.channelHue', 'H');
  protected readonly channelSaturationLabel = wrReadI18nText('colorPicker.channelSaturation', 'S%');
  protected readonly channelLightnessLabel = wrReadI18nText('colorPicker.channelLightness', 'L%');
  protected readonly channelAlphaLabel = wrReadI18nText('colorPicker.channelAlpha', 'A%');

  private readonly formatHexLabel = wrReadI18nText('colorPicker.formatHex', 'HEX');
  private readonly formatRgbLabel = wrReadI18nText('colorPicker.formatRgb', 'RGB');
  private readonly formatHslLabel = wrReadI18nText('colorPicker.formatHsl', 'HSL');

  /** A `computed`, because `WrSegmentedOption.label` is a plain string. */
  protected readonly tabOptions = computed<readonly WrSegmentedOption<Tab>[]>(() => [
    { value: 'hex', label: this.formatHexLabel() },
    { value: 'rgb', label: this.formatRgbLabel() },
    { value: 'hsl', label: this.formatHslLabel() },
  ]);

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-color-picker--${size}`);
    if (this.alpha()) parts.push('wr-color-picker--alpha');
    if (this.disabled()) parts.push('wr-color-picker--disabled');
    else if (this.readonly()) parts.push('wr-color-picker--readonly');
    return parts.join(' ');
  });

  /**
   * The one write we just made, held only until the sync effect has seen it.
   *
   * It exists so a drag keeps its continuous HSV values instead of being
   * re-quantised through its own hex round-trip. It used to be set and never
   * cleared, which turned "ignore this write" into "ignore this STRING,
   * forever": after the picker emitted `#ff0000` once, an app writing
   * `#ff0000` back — a reset button, a form patch, an undo — was silently
   * dropped for the rest of the component's life, and the surface kept
   * whatever colour the user had dragged to.
   */
  private lastEmitted: string | null = null;

  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');

  private onSwatchTarget(event: Event): void {
    // A focus the keyboard did not move shows no tooltip, as on any `wrPopover`.
    if (event.type === 'focusin' && this.modality.mostRecentModality !== 'keyboard') return;
    const button = (event.target as Element).closest<HTMLElement>('.wr-color-picker__swatch');
    if (!button || button.hasAttribute('disabled')) return;
    const swatch = this.presets()[Array.prototype.indexOf.call(button.parentElement?.children ?? [], button)];
    const text = swatch?.named ? swatch.label : '';
    const current = this.tip();
    if (!text) {
      if (current?.el === button) this.tip.set(null);
    } else if (current?.el !== button || current.text !== text) {
      this.tip.set({ el: button, text });
    }
  }

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('color-picker');
    // Native and delegated: one pair of listeners for the whole row, and no
    // change detection per `mouseover`.
    effect(onCleanup => {
      const row = this.swatchRow()?.nativeElement;
      if (!row || !isPlatformBrowser(this.platformId)) return;
      const listener = (event: Event): void => this.onSwatchTarget(event);
      row.addEventListener('mouseover', listener);
      row.addEventListener('focusin', listener);
      onCleanup(() => {
        row.removeEventListener('mouseover', listener);
        row.removeEventListener('focusin', listener);
      });
    });
    // A swatch that is gone, or the picker going inert, leaves no tooltip behind.
    effect(() => {
      this.presets();
      this.disabled();
      this.readonly();
      untracked(() => this.tip.set(null));
    });
    // External writes (via `[formField]` / `[(value)]`) flow the incoming hex
    // string back into the HSV source of truth. Our own emits are skipped via
    // `lastEmitted` so dragging keeps its continuous (unquantised) values.
    effect(() => {
      // A classic form `reset()` writes null into the model.
      const value = this.value() ?? '';
      // Released on every run, matched or not, so the NEXT write of the same
      // string, which can only come from outside, is honoured.
      const ours = value === this.lastEmitted;
      this.lastEmitted = null;
      if (ours) return;
      const rgb = parseColor(value) ?? { r: 0, g: 0, b: 0, a: 1 };
      const hsv = wrRgbToHsv(rgb);
      this.h.set(hsv.h);
      this.s.set(hsv.s);
      this.v.set(hsv.v);
      this.a.set(hsv.a);
      this.hexInput.set(fieldHex(rgb, this.alpha()));
    });
  }

  /**
   * Focus the picker — what Signal Forms calls to focus this control, from
   * `focusBoundControl()`. The host carries no tab stop, so the call goes to the
   * saturation surface: the first stop in the tab order, always rendered
   * whichever notation tab is showing, and it announces the field's error
   * description with it. A disabled picker is left alone, since its surfaces
   * drop to `tabindex="-1"`, which a script could still focus.
   */
  focus(options?: FocusOptions): void {
    if (!this.disabled()) this.area().nativeElement.focus(options);
  }

  // Drag handlers

  protected onPointerDown(event: PointerEvent, surface: Edges): void {
    if (this.disabled() || this.readonly()) return;
    // Primary button, primary pointer: a right-click used to open the context
    // menu AND start a drag, and a second finger used to fight the first one.
    if (event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    const target = event.currentTarget as HTMLElement;
    target.setPointerCapture(event.pointerId);

    const update = (e: PointerEvent): void => {
      if (this.disabled() || this.readonly()) return;
      this.updateFromEvent(e, target, surface);
    };
    const cleanup = (e: PointerEvent): void => {
      target.releasePointerCapture(e.pointerId);
      target.removeEventListener('pointermove', update);
      target.removeEventListener('pointerup', cleanup);
      target.removeEventListener('pointercancel', cleanup);
      this.touch.emit();
    };

    target.addEventListener('pointermove', update);
    target.addEventListener('pointerup', cleanup);
    // `pointercancel` never sends a `pointerup` after it, so without this the
    // move listener outlived the drag: a cancelled gesture left the surface
    // repainting the colour under a pointer that was only hovering.
    target.addEventListener('pointercancel', cleanup);
    this.updateFromEvent(event, target, surface);
  }

  // Keyboard handlers
  //
  // The three surfaces used to be bare `<div>`s carrying nothing but
  // `(pointerdown)` — no role, no name, no tab stop, no key handler — so the
  // control the component is built around was operable by pointer only. The
  // numeric HEX / RGB / HSL fields could always reach the same values, which is
  // why this is 4.1.2 rather than a total loss of keyboard access, but a
  // roleless div driving a colour is WCAG F59 either way.

  /**
   * Hue and alpha are real one-value sliders, so they take the APG slider keys —
   * the same set `wr-knob` and `wr-slider` implement, including Home / End.
   *
   * The horizontal arrows name a SIDE of the track and so follow the reading
   * direction, exactly as `wr-slider`'s do; the vertical pair names a value's
   * direction and never mirrors. PageUp and PageDown take the coarse step Shift
   * gives an arrow, and name a value too.
   */
  protected onSliderKeydown(event: KeyboardEvent, surface: 'hue' | 'alpha'): void {
    if (this.disabled() || this.readonly()) return;
    // Alt, Ctrl and Meta with an arrow belong to the browser (history, tab and word jumps).
    if (event.key.startsWith('Arrow') && (event.altKey || event.ctrlKey || event.metaKey)) return;
    const step = event.shiftKey ? KEY_STEP_COARSE : KEY_STEP;
    const inline = this.dir?.value === 'rtl' ? -step : step;
    const max = surface === 'hue' ? 360 : 100;
    const current = surface === 'hue' ? this.h() : this.a() * 100;
    let next: number;
    switch (event.key) {
      case 'ArrowRight':
        next = current + inline;
        break;
      case 'ArrowUp':
        next = current + step;
        break;
      case 'ArrowLeft':
        next = current - inline;
        break;
      case 'ArrowDown':
        next = current - step;
        break;
      case 'PageUp':
        next = current + KEY_STEP_COARSE;
        break;
      case 'PageDown':
        next = current - KEY_STEP_COARSE;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = max;
        break;
      default:
        return;
    }
    event.preventDefault();
    const value = wrClamp(next, 0, max);
    if (surface === 'hue') this.h.set(value);
    else this.a.set(value / 100);
    this.emit();
  }

  /**
   * The SV canvas is two axes at once, so the keys follow the picture: left and
   * right run along saturation, up and down along brightness — the directions
   * the thumb visibly moves. Shift takes ten percent at a time. PageUp and
   * PageDown take that coarse step along brightness, as they do on the two
   * sliders, and Home and End send saturation to its left and right ends.
   *
   * Not mirrored under `dir="rtl"`, unlike the two sliders above, and for the
   * reason given on `fraction()`: the canvas is a picture rather than a track, so
   * its gradient does not flip and neither may the keys that walk it.
   */
  protected onAreaKeydown(event: KeyboardEvent): void {
    if (this.disabled() || this.readonly()) return;
    // Alt, Ctrl and Meta with an arrow belong to the browser (history, tab and word jumps).
    if (event.key.startsWith('Arrow') && (event.altKey || event.ctrlKey || event.metaKey)) return;
    const step = (event.shiftKey ? KEY_STEP_COARSE : KEY_STEP) / 100;
    switch (event.key) {
      case 'ArrowRight':
        this.s.set(wrClamp(this.s() + step, 0, 1));
        break;
      case 'ArrowLeft':
        this.s.set(wrClamp(this.s() - step, 0, 1));
        break;
      case 'ArrowUp':
        this.v.set(wrClamp(this.v() + step, 0, 1));
        break;
      case 'ArrowDown':
        this.v.set(wrClamp(this.v() - step, 0, 1));
        break;
      case 'PageUp':
        this.v.set(wrClamp(this.v() + KEY_STEP_COARSE / 100, 0, 1));
        break;
      case 'PageDown':
        this.v.set(wrClamp(this.v() - KEY_STEP_COARSE / 100, 0, 1));
        break;
      case 'Home':
        this.s.set(0);
        break;
      case 'End':
        this.s.set(1);
        break;
      default:
        return;
    }
    event.preventDefault();
    this.emit();
  }

  /** Leaving a surface is what "touched" means, the same as leaving the hex field. */
  protected onSurfaceBlur(): void {
    this.touch.emit();
  }

  /**
   * The pointer's position along a surface, as a 0–1 fraction.
   *
   * Measured from whichever edge the surface STARTS at, and the two surfaces do
   * not agree on what that means — deliberately.
   *
   * The hue and alpha bars are one-value tracks with `role="slider"`, the same
   * widget `wr-slider` is, so they mirror: their thumbs are placed with
   * `inset-inline-start` and their gradients are flipped by a `[dir='rtl']` rule,
   * which makes the reader's start the physical right edge under `dir="rtl"`.
   * Opacity 100% used to sit at the physical right in both directions, i.e. at
   * the reader's START in RTL, while the format strip in the same panel mirrored
   * correctly.
   *
   * The SV canvas does NOT mirror, and stays measured from `rect.left`. It is a
   * two-axis colour FIELD, not a track — the component says so itself by giving
   * it `role="group"` rather than `role="slider"`, because it carries two values
   * and a slider has one. A picture with no start and no end has nothing to
   * mirror, and flipping it would only move white to the other side of an image
   * every colour picker in the world draws the same way.
   */
  private fraction(event: PointerEvent, rect: DOMRect, surface: Edges): number {
    const offset =
      surface !== 'sv' && this.dir?.value === 'rtl' ? rect.right - event.clientX : event.clientX - rect.left;
    return wrClamp(offset / rect.width, 0, 1);
  }

  private updateFromEvent(event: PointerEvent, target: HTMLElement, surface: Edges): void {
    const rect = target.getBoundingClientRect();
    const x = this.fraction(event, rect, surface);

    if (surface === 'sv') {
      const y = wrClamp((event.clientY - rect.top) / rect.height, 0, 1);
      this.s.set(x);
      this.v.set(1 - y);
    } else if (surface === 'hue') {
      this.h.set(x * 360);
    } else {
      this.a.set(x);
    }
    this.emit();
  }

  // Hex input handlers

  protected onHexInput(event: Event): void {
    if (this.disabled() || this.readonly()) return;
    const raw = (event.target as HTMLInputElement).value;
    this.hexInput.set(raw);
    const rgb = wrParseHex(raw);
    if (!rgb) return;
    const hsv = wrRgbToHsv(rgb);
    this.h.set(hsv.h);
    this.s.set(hsv.s);
    this.v.set(hsv.v);
    this.a.set(hsv.a);
    this.emitWithoutHexSync();
  }

  protected onHexBlur(): void {
    // Re-sync the input with the canonical value (in case the user typed invalid).
    this.hexInput.set(this.hexField());
    this.touch.emit();
  }

  // Emission

  private emit(): void {
    this.emitWithoutHexSync();
    this.hexInput.set(this.hexField());
  }

  private emitWithoutHexSync(): void {
    const next = this.formatted();
    // An equal write changes nothing, so the sync effect would never run to
    // release the guard.
    if (next === this.value()) return;
    this.lastEmitted = next;
    this.value.set(next);
  }

  // Tab + channel handlers

  protected onTabChange(tab: Tab | null): void {
    if (tab) this.activeTab.set(tab);
  }

  /**
   * The number in a channel box, or `null` while there is none. An emptied box is
   * someone mid-retype, not a request for zero: `Number('')` is 0, so committing it
   * turned the colour black — or, for the alpha box, fully transparent.
   */
  private channelValue(event: Event): number | null {
    const raw = (event.target as HTMLInputElement).value;
    if (!raw.trim()) return null;
    const n = Number(raw);
    return Number.isNaN(n) ? null : n;
  }

  protected onRgbChannel(channel: 'r' | 'g' | 'b', event: Event): void {
    if (this.disabled() || this.readonly()) return;
    const typed = this.channelValue(event);
    if (typed === null) return;
    const n = wrClamp(typed, 0, 255);
    const current = this.rgb();
    const next: WrRgb = { ...current, [channel]: n };
    this.applyRgb(next);
  }

  protected onHslChannel(channel: 'h' | 's' | 'l', event: Event): void {
    if (this.disabled() || this.readonly()) return;
    const n = this.channelValue(event);
    if (n === null) return;
    const current = this.hslView();
    const next: WrHsl =
      channel === 'h' ? { ...current, h: wrClamp(n, 0, 360) } : { ...current, [channel]: wrClamp(n, 0, 100) / 100 };
    // Straight into HSV rather than through RGB, which has no hue to hand back at grey.
    const v = next.l + next.s * Math.min(next.l, 1 - next.l);
    this.h.set(next.h);
    this.s.set(v === 0 ? 0 : 2 * (1 - next.l / v));
    this.v.set(v);
    this.emit();
    this.typedHsl.set({ hsl: next, value: this.value() });
  }

  protected onAlphaPercent(event: Event): void {
    if (this.disabled() || this.readonly()) return;
    const typed = this.channelValue(event);
    if (typed === null) return;
    this.a.set(wrClamp(typed, 0, 100) / 100);
    this.emit();
  }

  protected onSwatchClick(hex: string): void {
    if (this.disabled() || this.readonly()) return;
    const rgb = wrParseHex(hex);
    if (!rgb) return;
    // A 6-digit swatch says nothing about alpha, and `wrParseHex` reports the
    // absence as `1` — so picking a preset used to silently snap a translucent
    // colour back to fully opaque.
    this.applyRgb(hasAlphaDigits(hex) ? rgb : { ...rgb, a: this.a() });
  }

  /** Push an RGB triple into the HSV source of truth. */
  private applyRgb(rgb: WrRgb): void {
    const hsv = wrRgbToHsv(rgb);
    this.h.set(hsv.h);
    this.s.set(hsv.s);
    this.v.set(hsv.v);
    this.a.set(hsv.a);
    this.emit();
  }
}
