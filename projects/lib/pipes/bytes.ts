/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Pipe } from '@angular/core';
import type { PipeTransform } from '@angular/core';

import { wrIntlNumberFormat, wrLocale } from 'ngwr/utils';

import { lastText } from './last-text';

/**
 * Binary magnitudes, as the `Intl` unit that labels each one. The COUNTING is
 * 1024-based and these names are decimal — which is the same thing the old
 * hand-written `['B', 'KB', 'MB', …]` table did, and what almost every file
 * manager does. Strictly, 1024 bytes is a kibibyte; `Intl` has no unit for it.
 */
const UNITS = ['byte', 'kilobyte', 'megabyte', 'gigabyte', 'terabyte', 'petabyte'] as const;

/**
 * `Intl`'s NARROW unit, with one space put back between it and the number.
 *
 * Neither display mode is right on its own. `short` spells the smallest unit
 * as a word — "512 byte", "0 byte" in English, "0 Byte" in German — which is
 * both worse copy than the `B` this pipe has always rendered and a bigger
 * change than the fix is worth. `narrow` gives `B` / `Б` / `o` correctly and
 * then closes the gap: "1.2kB".
 *
 * So the parts are reassembled rather than the string. Going through
 * `formatToParts` is what keeps the ORDER the locale's own — Hebrew puts the
 * unit first, and hand-joining `${n} ${unit}` would silently straighten every
 * such locale into English order.
 */
function format(locale: string, value: number, unit: number, fractionDigits: number): string {
  const parts = wrIntlNumberFormat(locale, {
    style: 'unit',
    unit: UNITS[unit],
    unitDisplay: 'narrow',
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  }).formatToParts(value);

  const at = parts.findIndex(part => part.type === 'unit');
  if (at === -1) return parts.map(part => part.value).join('');

  const out = parts.map(part => part.value);
  // The slot on the number's side of the unit: already a separator in some
  // locales, absent in others.
  const gap = at === 0 ? 1 : at - 1;
  if (parts[gap]?.type === 'literal') out[gap] = ' ';
  else out.splice(at === 0 ? 1 : at, 0, ' ');
  return out.join('');
}

/**
 * Humanise a byte count using binary (1024-based) units, in the reader's locale.
 *
 * @example
 * ```html
 * {{ 1234 | wrBytes }}            <!-- en: "1.2 kB"   de: "1,2 kB"   ru: "1,2 кБ" -->
 * {{ 1234567 | wrBytes: 0 }}      <!-- en: "1 MB"     fr: "1 Mo"                  -->
 * {{ 0 | wrBytes }}               <!-- en: "0 B"      ru: "0 Б"                   -->
 * ```
 *
 * **Both halves come from `Intl`, and the unit table is not the catalog's**, so
 * every locale ICU ships is covered. The locale is `wrLocale()`: the interface
 * language of `provideWrI18n()`, or `LOCALE_ID` in an app without it.
 *
 * {@link wrFormatBytes} is the same output as a function.
 */
// eslint-disable-next-line @angular-eslint/no-pipe-impure -- a pure pipe cannot follow a language switch
@Pipe({ name: 'wrBytes', pure: false })
export class WrBytes implements PipeTransform {
  private readonly locale = wrLocale();
  private readonly cached = lastText();

  transform(value: number | string | null | undefined, decimals = 1): string {
    const locale = this.locale();
    return this.cached([value, decimals, locale], () => wrFormatBytes(value, locale, decimals));
  }
}

/**
 * A byte count in binary (1024-based) units, in the given locale: the same
 * output as the `wrBytes` pipe, for a string built in TypeScript. `null`,
 * `undefined` and an empty string give an empty string; zero, a negative
 * number and a value that is not a number give `0 B`.
 *
 * @example
 * ```ts
 * wrFormatBytes(1234, 'en-US');       // "1.2 kB"
 * wrFormatBytes(1234567, 'fr-FR', 0); // "1 Mo"
 * ```
 */
export function wrFormatBytes(value: number | string | null | undefined, locale: string, decimals = 1): string {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return '';
  const n = Number(value);
  if (!Number.isFinite(n) || n <= 0) return format(locale, 0, 0, 0);

  // Floored as well as capped: for `0 < n < 1` the log is negative, so an
  // unclamped index reads `UNITS[-1]` (`undefined`) and divides by `1024 ** -1`,
  // which rendered `0.5` as "512.0 undefined".
  const i = Math.min(Math.max(0, Math.floor(Math.log(n) / Math.log(1024))), UNITS.length - 1);
  // Whole bytes never show a fractional part.
  const digits = (unit: number): number => (unit === 0 ? 0 : Math.max(0, decimals));
  let unit = i;
  let scaled = n / 1024 ** unit;
  // A value that rounds up to 1024 belongs to the next unit: "1,024.0 kB" is "1.0 MB".
  while (unit < UNITS.length - 1 && Number(scaled.toFixed(Math.min(digits(unit), 100))) >= 1024) {
    unit++;
    scaled = n / 1024 ** unit;
  }
  return format(locale, scaled, unit, digits(unit));
}
