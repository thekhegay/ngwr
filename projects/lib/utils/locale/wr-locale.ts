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

/**
 * The locale numbers are written in, as a signal: the interface language of
 * `provideWrI18n()`, which follows `WrI18n.use()`, and `LOCALE_ID` in an app
 * without it. A language that is not a BCP 47 tag (`en_US`) cannot format, so
 * the signal holds `LOCALE_ID` while it is one.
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
    return wrIsLocaleTag(tag) ? tag : fallback;
  });
}
