/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Signal, computed, inject, signal } from '@angular/core';

import { WrI18n, wrInterpolate } from './i18n';
import type { WrI18nParams } from './i18n-config';

/** What `WrI18n.t` returns on a miss here: it skips `missingHandler`, and no catalog holds this. */
const MISS = '\u0000wr-i18n-miss';

/**
 * Helper for component default text. Returns a reactive string that:
 *
 * 1. Prefers the consumer's override (an `input<string | null>()` value).
 * 2. Falls back to the i18n catalog under `key` — re-renders on locale
 *    change so a switcher updates the DOM live.
 * 3. Falls back to `fallback` when no `WrI18n` is provided OR the catalog
 *    is missing the key.
 *
 * Components don't need a hard dependency on `provideWrI18n` — without it,
 * the fallback is returned and everything still works.
 *
 * @example
 * ```ts
 * readonly emptyText = input<string | null>(null);
 * protected readonly empty = useI18nText(this.emptyText, 'table.empty', 'No data');
 *
 * // In template:  <div>{{ empty() }}</div>
 * ```
 */
export function useI18nText(binding: Signal<string | null | undefined>, key: string, fallback: string): Signal<string> {
  const i18n = inject(WrI18n, { optional: true });
  if (!i18n) {
    return computed(() => {
      const v = binding();
      return v ?? fallback;
    });
  }

  return computed(() => {
    const v = binding();
    if (v !== null && v !== undefined && v !== '') return v;
    // A miss answers the sentinel, so a custom `missingHandler` never sees a built-in key.
    const translated = i18n.t(key, undefined, { fallback: MISS });
    return translated === MISS ? fallback : translated;
  });
}

/**
 * {@link useI18nText} without a binding to forward — for a built-in string the
 * component exposes no override input for. Same reactivity, same fallback
 * rules; the only difference is the missing first argument.
 *
 * It used to return a plain `string`, resolved once at injection time, and
 * that was wrong in the ordinary case rather than an edge one: `WrI18n` writes
 * every loader-backed catalog from `firstValueFrom(...).then(...)`, so even a
 * static loader serving an object literal lands a microtask AFTER the first
 * change-detection pass. Every component built in that pass read an empty
 * catalog and froze its English fallback for the life of the app — in one
 * `<wr-date-picker>` the field said "Открыть календарь" and the calendar
 * button beside it "Open calendar", off the same key.
 */
export function wrReadI18nText(key: string, fallback: string): Signal<string> {
  const i18n = inject(WrI18n, { optional: true });
  if (!i18n) return computed(() => fallback);

  return computed(() => {
    const v = i18n.t(key, undefined, { fallback: MISS });
    return v === MISS ? fallback : v;
  });
}

/** Tiny shim — useful when the caller doesn't have an `input` to forward. */
export function nullSignal(): Signal<null> {
  return signal(null).asReadonly();
}

/**
 * Build a per-call formatter for parametrized labels (e.g. ARIA labels
 * that interpolate a per-row value: `"Remove {{label}}"`). Returns a
 * function the template calls with the params for the current item.
 *
 * The returned function:
 * - Re-resolves the i18n catalog on every call (live locale switches just
 *   work — re-rendered templates pick up new strings).
 * - Falls back to the literal `fallback` template with the same
 *   `{{name}}` syntax when no `WrI18n` provider is present, or when the
 *   key is missing.
 *
 * Use this for labels that vary per row. For static labels, prefer
 * {@link useI18nText} or {@link wrReadI18nText}.
 *
 * @example
 * ```ts
 * protected readonly removeChipLabel = useI18nFormatter('select.removeItem', 'Remove {{label}}');
 *
 * // In template:
 * // [attr.aria-label]="removeChipLabel({ label: chip.label })"
 * ```
 */
export function useI18nFormatter(key: string, fallback: string): (params?: WrI18nParams) => string {
  const i18n = inject(WrI18n, { optional: true });
  if (!i18n) {
    return (params?: WrI18nParams) => wrInterpolate(fallback, params);
  }
  return (params?: WrI18nParams) => {
    const v = i18n.t(key, params, { fallback: MISS });
    return v === MISS ? wrInterpolate(fallback, params, i18n.locale()) : v;
  };
}
