/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { LOCALE_ID, type Signal, computed, inject } from '@angular/core';

import { WR_LIVE_LOCALE } from './live-locale';

/** Whether `Intl` reads `tag` as a BCP 47 locale: `en_US` is not one. @internal */
export function wrIsLocaleTag(tag: string): boolean {
  try {
    return Intl.getCanonicalLocales(tag).length > 0;
  } catch {
    return false;
  }
}

/** Whether `locale` is `language` told more exactly: `de-CH` of `de`. @internal */
export function wrIsLocaleOf(locale: string, language: string): boolean {
  if (!wrIsLocaleTag(locale) || !wrIsLocaleTag(language)) return false;
  return Intl.getCanonicalLocales(locale)[0].startsWith(`${Intl.getCanonicalLocales(language)[0]}-`);
}

/**
 * The locale numbers are written in, as a signal: the interface language of
 * `provideWrI18n()`, which follows `WrI18n.use()`, and `LOCALE_ID` in an app
 * without it. The signal also holds `LOCALE_ID` while
 *
 * - it tells the language more exactly: under `de-CH` an interface in `de`
 *   keeps the Swiss format;
 * - the language is not a BCP 47 tag (`en_US`) and cannot format.
 *
 * Must be called in an injection context. Dates read `wrDateLocale()` from
 * `ngwr/date`, which also honours a pinned locale.
 *
 * @example
 * ```ts
 * private readonly locale = wrLocale();
 * protected readonly total = computed(() => wrFormatNumber(this.amount(), this.locale()));
 * ```
 */
export function wrLocale(): Signal<string> {
  const fallback = inject(LOCALE_ID);
  const live = inject(WR_LIVE_LOCALE, { optional: true });
  if (!live) return computed(() => fallback);
  return computed(() => {
    const tag = live();
    return wrIsLocaleTag(tag) && !wrIsLocaleOf(fallback, tag) ? tag : fallback;
  });
}
