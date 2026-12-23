/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Signal, computed, inject } from '@angular/core';

import { WR_LIVE_LOCALE, wrIsLocaleOf, wrIsLocaleTag } from 'ngwr/utils';

import { WR_DATE_LOCALE } from './tokens';
import { WR_DATE_LOCALE_PINNED } from './tokens/wr-date-locale-pinned.token';

/**
 * The locale dates are written in, as a signal. Highest first:
 *
 * 1. `withDates({ locale })`: a pin, which a language switch does not move.
 * 2. `WrI18n.locale()`, when the app calls `provideWrI18n()`: the interface
 *    language, which `WrI18n.use()` changes at runtime.
 * 3. `LOCALE_ID`.
 *
 * `LOCALE_ID` stays while it tells the interface language more exactly: under
 * `en-GB` an interface in `en` keeps the British order of day and month. It
 * also stays while the language is not a BCP 47 tag (`en_US`) and cannot format
 * a date.
 *
 * Must be called in an injection context. The native adapter formats in it; an
 * adapter of your own reads it to follow the same rule.
 *
 * @example
 * ```ts
 * private readonly locale = wrDateLocale();
 * protected readonly weekday = computed(() =>
 *   new Intl.DateTimeFormat(this.locale(), { weekday: 'long' }).format(this.date()),
 * );
 * ```
 */
export function wrDateLocale(): Signal<string> {
  const fixed = inject(WR_DATE_LOCALE);
  const live = inject(WR_DATE_LOCALE_PINNED) ? null : inject(WR_LIVE_LOCALE, { optional: true });
  if (!live) return computed(() => fixed);
  return computed(() => {
    const tag = live();
    return wrIsLocaleTag(tag) && !wrIsLocaleOf(fixed, tag) ? tag : fixed;
  });
}
