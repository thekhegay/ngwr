/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  LOCALE_ID,
  Renderer2,
  ViewEncapsulation,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  PLATFORM_ID,
} from '@angular/core';

import { WrCountUp } from 'ngwr/counter';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WrPlatform } from 'ngwr/platform';
import { wrNumAttr, wrCheckStyles, wrDropServerAttrs, wrMarkServerAttrs } from 'ngwr/utils';

/** Digits with one optional point and a sign: the form `Intl` reads exactly. */
const PLAIN_DECIMAL = /^[+-]?(?:\d+\.?\d*|\.\d+)$/;

const TOGGLE_ATTRS = ['role', 'tabindex', 'aria-pressed', 'aria-disabled'] as const;

/**
 * KPI card — label + big number + optional prefix/suffix + delta. Pair
 * with `<wr-statistic-group>` for a responsive dashboard grid.
 *
 * When `value` is numeric the number counts up (eased) from its previous
 * value to the new one on every change — see `animate`. String values and
 * `prefers-reduced-motion` render instantly.
 *
 * @example
 * ```html
 * <wr-statistic label="Active users" [value]="12345" suffix="users" />
 * <wr-statistic label="Revenue" [value]="9512" prefix="$" [delta]="12.4" />
 * <wr-statistic label="Churn" [value]="1.8" suffix="%" [precision]="1" />
 * <wr-statistic label="Overdue" [value]="7" [(pressed)]="onlyOverdue">3 this week</wr-statistic>
 * ```
 *
 * @see https://ngwr.dev/reference/components/statistic
 */
@Component({
  selector: 'wr-statistic',
  templateUrl: './statistic.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-statistic',
    '[class.wr-statistic--pressable]': 'pressable()',
    '[class.wr-statistic--pressed]': 'pressed() === true',
    '[class.wr-statistic--disabled]': 'pressable() && disabled()',
    '(click)': 'onHostClick()',
    '(keydown)': 'onHostKeydown($event)',
  },
  imports: [WrCountUp],
})
export class WrStatistic {
  private readonly platform = inject(WrPlatform);
  private readonly locale = inject(LOCALE_ID);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * The caption above the figure — what the number counts. Keep it short; the
   * value is the thing being read, and this names it.
   */
  readonly label = input<string>('');

  /** The number (or string) to display in the main slot. */
  readonly value = input<number | string | null>(null);

  /** Prefix glyph / symbol (e.g. `'$'`). */
  readonly prefix = input<string>('');

  /** Suffix glyph / unit (e.g. `'%'`, `'kg'`). */
  readonly suffix = input<string>('');

  /** Fixed number of decimals applied to numeric values. @default 0 */
  readonly precision = input(0, { transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 0)) });

  /**
   * Count up to a new numeric `value` instead of swapping instantly. Always
   * off for string values or under `prefers-reduced-motion`. @default true
   */
  readonly animate = input(true, { transform: coerceBooleanProperty });

  /** Count-up duration (ms). @default 700 */
  readonly duration = input(700, { transform: wrNumAttr(700) });

  /**
   * Toggle state, for a tile that filters what is under it. `undefined` (default)
   * is the static card. A boolean makes the card a toggle button: `role="button"`,
   * a tab stop, `aria-pressed`, the `wr-statistic--pressable` and
   * `wr-statistic--pressed` modifiers, and a click, Enter or Space flips it. Its
   * accessible name is what it shows, with the final figure in place of the
   * count. A `model()` takes no attribute transform, so set it as
   * `[pressed]="true"` or two-way as `[(pressed)]="on"`; a bare `pressed`
   * attribute is not a value. Project nothing interactive into such a card: no
   * button, link, field or chart with a tooltip, since a control inside a button
   * does not reach every screen reader.
   *
   * @default undefined
   */
  readonly pressed = model<boolean | undefined>(undefined);

  /**
   * Leave `pressed` to the app. A click, Enter or Space emits `pressedRequest`
   * with the state the user asked for and writes nothing: the card keeps showing
   * `pressed` until the app binds a new value. For one tile of several, where
   * `[pressed]` is derived from the view the app shows. Nothing on a static card.
   *
   * @default false
   */
  readonly controlled = input(false, { transform: coerceBooleanProperty });

  /**
   * The state the user asked for. Emitted only while `controlled`, in place of
   * the write to `pressed`.
   */
  readonly pressedRequest = output<boolean>();

  /**
   * Turn a toggle card off, the way `<wr-btn>` is: a click, Enter and Space do
   * nothing, it leaves the tab order, it is marked `aria-disabled="true"` and
   * dimmed, with the `wr-statistic--disabled` modifier. It still shows whether it
   * is pressed. Nothing on a static card.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  protected readonly pressable = computed(() => this.pressed() !== undefined);

  /**
   * The current value coerced to a finite number, or `null` when `value` is
   * a non-numeric string / empty / nullish (rendered as-is).
   */
  protected readonly numericValue = computed<number | null>(() => {
    const raw = this.value();
    if (raw === null || raw === '') return null;
    const n = typeof raw === 'number' ? raw : coerceNumberProperty(raw, Number.NaN);
    return Number.isFinite(n) ? n : null;
  });

  /** Whether the value should count up (browser, numeric, opted-in, motion allowed). */
  protected readonly animated = computed<boolean>(
    () =>
      this.platform.isBrowser &&
      this.animate() &&
      !this.platform.prefersReducedMotion() &&
      typeof this.value() === 'number' &&
      this.numericValue() !== null
  );

  /** Animation start — the previously-rendered numeric value (0 on first paint). */
  protected readonly animateFrom = signal(0);

  /** Bookkeeping: the last numeric value seen, fed back as the next `from`. */
  private readonly lastNumeric = signal(0);

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('statistic');
    // Whenever the numeric value changes, snapshot the prior value as the
    // count-up start, then remember the new one for the next transition.
    effect(() => {
      const next = this.numericValue();
      if (next === null) return;
      untracked(() => {
        this.animateFrom.set(this.lastNumeric());
        this.lastNumeric.set(next);
      });
    });

    // Not host bindings: those would strip a consumer's own `[attr.role]`,
    // `[attr.tabindex]`, `[attr.aria-pressed]` or `[attr.aria-disabled]` from a
    // static card.
    const renderer = inject(Renderer2);
    const el = this.host.nativeElement;
    let before: Record<string, string | null> | null = null;
    let ownTabStop = false;
    // Whether `disabled` took the card's own tab stop away, to give back the same one.
    let droppedTabStop = false;
    // Whether the card wrote `aria-disabled`, so one the consumer binds is left alone otherwise.
    let marked = false;
    // The consumer's `aria-disabled` at the moment the card overwrote it.
    let ariaBefore: string | null = null;
    // Watches the attribute while the card holds it, so a value the consumer binds in
    // the meantime is the one given back. The card's own writes are drained from the queue.
    let watcher: MutationObserver | null = null;
    const stopWatching = (): void => {
      watcher?.disconnect();
      watcher = null;
    };
    const markAria = (): void => {
      renderer.setAttribute(el, 'aria-disabled', 'true');
      watcher?.takeRecords();
    };
    inject(DestroyRef).onDestroy(stopWatching);
    const restoreAria = (): void => {
      // A consumer write the observer has not delivered yet is still the latest value.
      if (watcher?.takeRecords().length) ariaBefore = el.getAttribute('aria-disabled');
      stopWatching();
      if (ariaBefore === null) renderer.removeAttribute(el, 'aria-disabled');
      else renderer.setAttribute(el, 'aria-disabled', ariaBefore);
    };
    const restore = (name: string): void => {
      const value = before?.[name] ?? null;
      if (value === null) renderer.removeAttribute(el, name);
      else renderer.setAttribute(el, name, value);
    };
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    let first = true;
    effect(() => {
      const pressed = this.pressed();
      const off = this.disabled();
      if (first && isBrowser) wrDropServerAttrs(el, TOGGLE_ATTRS);
      first = false;
      if (pressed === undefined) {
        if (before) {
          for (const name of ['role', 'aria-pressed']) restore(name);
          if (marked) restoreAria();
          if (ownTabStop && el.getAttribute('tabindex') === '0') renderer.removeAttribute(el, 'tabindex');
        }
        before = null;
        ownTabStop = false;
        droppedTabStop = false;
        marked = false;
        return;
      }
      if (!before) {
        before = Object.fromEntries(TOGGLE_ATTRS.map(name => [name, el.getAttribute(name)]));
        // Written once, on entering the mode: a tab stop the consumer sets, such
        // as a roving `-1`, stays theirs.
        ownTabStop = before['tabindex'] === null;
        if (!isBrowser) wrMarkServerAttrs(el, ['role', 'aria-pressed', 'tabindex']);
        if (ownTabStop) renderer.setAttribute(el, 'tabindex', '0');
      }
      renderer.setAttribute(el, 'role', 'button');
      renderer.setAttribute(el, 'aria-pressed', String(pressed));
      // Out of the tab order while off, as the `<wr-btn>` element is. Only the stop
      // the card wrote itself: one the consumer set stays theirs.
      if (off && ownTabStop && !droppedTabStop && el.getAttribute('tabindex') === '0') {
        renderer.removeAttribute(el, 'tabindex');
        droppedTabStop = true;
      } else if (!off && droppedTabStop) {
        if (!el.hasAttribute('tabindex')) renderer.setAttribute(el, 'tabindex', '0');
        droppedTabStop = false;
      }
      if (off && !marked) {
        ariaBefore = el.getAttribute('aria-disabled');
        if (!isBrowser) wrMarkServerAttrs(el, ['aria-disabled']);
        if (typeof MutationObserver !== 'undefined') {
          watcher = new MutationObserver(() => {
            ariaBefore = el.getAttribute('aria-disabled');
            markAria();
          });
          watcher.observe(el, { attributes: true, attributeFilter: ['aria-disabled'] });
        }
        markAria();
      } else if (!off && marked) restoreAria();
      marked = off;
    });
  }

  protected onHostClick(): void {
    const pressed = this.pressed();
    if (pressed === undefined || this.disabled()) return;
    if (this.controlled()) this.pressedRequest.emit(!pressed);
    else this.pressed.set(!pressed);
  }

  protected onHostKeydown(event: KeyboardEvent): void {
    if (this.pressed() === undefined || event.target !== this.host.nativeElement) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;
    // Space would scroll the page.
    event.preventDefault();
    if (!event.repeat) this.host.nativeElement.click();
  }

  /**
   * Static (non-animated) display string. Numeric values honour `precision`
   * and locale grouping so they match the count-up output; everything else
   * renders verbatim with an em-dash fallback.
   */
  protected readonly displayValue = computed<string>(() => {
    const n = this.numericValue();
    if (n !== null) {
      // A plain decimal string is formatted as it is, the way `wrNumber` does it,
      // so a long amount keeps every digit. `format()` has taken a string since
      // ES2023, though the ES2022 lib types it as a number only.
      const raw = typeof this.value() === 'string' ? String(this.value()).trim() : '';
      return new Intl.NumberFormat(this.locale, {
        minimumFractionDigits: this.precision(),
        maximumFractionDigits: this.precision(),
      }).format(PLAIN_DECIMAL.test(raw) ? (raw as unknown as number) : n);
    }
    // `numericValue` above already reads `''` as "no value"; rendering it
    // verbatim put an empty card on screen instead of the placeholder.
    const raw = this.value();
    return raw === null || raw === undefined || raw === '' ? '—' : String(raw);
  });

  /**
   * Optional delta vs previous period — shown as `+x.x%` (or `-x.x%`).
   * Use `deltaSuffix` to change the trailing unit.
   */
  readonly delta = input<number | null>(null, {
    transform: (v: unknown): number | null => {
      if (v === null || v === undefined || v === '') return null;
      const n = coerceNumberProperty(v, Number.NaN);
      return Number.isFinite(n) ? n : null;
    },
  });

  // The default moved from the literal `'%'` to `null` so the catalog gets a
  // say. `%` is a string the LIBRARY owns and no locale could reach: a locale
  // that writes it differently — or writes it as a word — had nowhere to put
  // that but a per-instance binding on every `<wr-statistic>` on the page. A
  // bound value still wins, exactly as before, which is what makes this safe.
  /** Unit appended to the delta value. Falls back to `statistic.deltaSuffix`, then `'%'`. */
  readonly deltaSuffix = input<string | null>(null);

  protected readonly hasDelta = computed(() => this.delta() !== null);

  protected readonly deltaDirection = computed<'up' | 'down' | 'flat'>(() => {
    const d = this.delta();
    if (d === null || d === 0) return 'flat';
    return d > 0 ? 'up' : 'down';
  });

  protected readonly resolvedDeltaSuffix = useI18nText(this.deltaSuffix, 'statistic.deltaSuffix', '%');

  /** `{{value}}{{suffix}}` — the join, so a locale owns the space before the unit. */
  private readonly deltaFormat = useI18nFormatter('statistic.delta', '{{value}}{{suffix}}');

  /**
   * The delta chip, e.g. `+12.4%`.
   *
   * It was `` `${sign}${d}${suffix}` ``, printed one line under a value that
   * goes through `Intl.NumberFormat` — so the two disagreed inside one
   * component: ar-SA showed `١٬٢٣٤٬٥٦٧٫٨٩` above a Latin `12.4%`, and de-DE
   * `1.234.567,89` above `+12.4%`. The sign comes from `signDisplay`, which also
   * fixes the RTL half of it: `+` written by hand is a neutral character that
   * the BiDi algorithm moves to the other end of the number.
   *
   * The digit count is taken from the number rather than from `precision()`,
   * which describes the VALUE and not the delta — so what renders is the same
   * digits as before, in the locale's own numerals. One exception, and it is an
   * improvement rather than a regression: a magnitude JavaScript prints in
   * exponent notation (`1e-7`, `1e+21`) used to reach the DOM that way and is
   * now formatted as a number.
   */
  protected readonly deltaText = computed(() => {
    const d = this.delta();
    if (d === null) return '';
    const decimals = Math.min(20, (String(Math.abs(d)).split('.')[1] ?? '').length);
    const value = new Intl.NumberFormat(this.locale, {
      signDisplay: 'exceptZero',
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    }).format(d);
    return this.deltaFormat({ value, suffix: this.resolvedDeltaSuffix() });
  });
}
