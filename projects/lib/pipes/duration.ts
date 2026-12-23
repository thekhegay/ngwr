/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Pipe } from '@angular/core';
import type { PipeTransform } from '@angular/core';

import { wrIntlListFormat, wrIntlNumberFormat, wrLocale } from 'ngwr/utils';

import { lastText } from './last-text';
import type { WrDurationStyle, WrDurationUnit } from './types';

/** Each unit's length in milliseconds, largest first. */
const UNIT_MS: readonly (readonly [WrDurationUnit, number])[] = [
  ['day', 86_400_000],
  ['hour', 3_600_000],
  ['minute', 60_000],
  ['second', 1000],
  ['millisecond', 1],
];

const CLOCK_UNITS: ReadonlySet<WrDurationUnit> = new Set(['hour', 'minute', 'second']);
const LIST_UNITS: ReadonlySet<WrDurationUnit> = new Set(['day', 'hour', 'minute', 'second']);

function formatClock(ms: number, locale: string): string {
  const { hour = 0, minute = 0, second = 0 } = wrSplitDuration(ms, CLOCK_UNITS);
  const digits = (n: number, width: number): string =>
    wrIntlNumberFormat(locale, { useGrouping: false, minimumIntegerDigits: width }).format(n);
  const tail = `${digits(minute, hour > 0 ? 2 : 1)}:${digits(second, 2)}`;
  return hour > 0 ? `${digits(hour, 1)}:${tail}` : tail;
}

function formatTimer(ms: number, locale: string): string {
  const { day = 0, hour = 0, minute = 0, second = 0 } = wrSplitDuration(ms, LIST_UNITS);
  const two = wrIntlNumberFormat(locale, { useGrouping: false, minimumIntegerDigits: 2 });
  const clock = [hour, minute, second].map(n => two.format(n)).join(':');
  if (day === 0) return clock;
  const days = wrIntlNumberFormat(locale, { style: 'unit', unit: 'day', unitDisplay: 'narrow' }).format(day);
  return `${days} ${clock}`;
}

function formatUnits(ms: number, locale: string): string {
  const parts = wrSplitDuration(ms, LIST_UNITS);
  const unit = (name: WrDurationUnit, n: number): string =>
    wrIntlNumberFormat(locale, { style: 'unit', unit: name, unitDisplay: 'short' }).format(n);

  const words = (Object.entries(parts) as [WrDurationUnit, number][])
    .filter(([, n]) => n > 0)
    .map(([name, n]) => unit(name, n));
  if (words.length === 0) return unit('second', 0);
  return wrIntlListFormat(locale, { style: 'narrow', type: 'unit' }).format(words);
}

/**
 * Split a span of milliseconds into the units asked for. A unit left out is
 * carried into the next larger one that is kept, so `['hour', 'minute',
 * 'second']` over three days and an hour reads 73 hours; the smallest unit kept
 * floors whatever remains. Shared with `wr-statistic-countdown`, whose format
 * tokens pick the units.
 *
 * @internal
 */
export function wrSplitDuration(
  ms: number,
  units: ReadonlySet<WrDurationUnit>
): Readonly<Partial<Record<WrDurationUnit, number>>> {
  const out: Partial<Record<WrDurationUnit, number>> = {};
  let rest = ms;
  for (const [unit, size] of UNIT_MS) {
    if (!units.has(unit)) continue;
    const n = Math.floor(rest / size);
    out[unit] = n;
    rest -= n * size;
  }
  return out;
}

/**
 * A span of milliseconds as text, in the given locale.
 *
 * Three styles. `'clock'` is digits and colons: `1:30:00`, and `5:07` under an
 * hour; days are carried into the hours, since a clock has no day digit, so two
 * days read `48:00:00`. `'units'` is every non-zero unit as a word the locale
 * writes, `1 hr 30 min` in English and `1 h 30 min` in French, through
 * `Intl.NumberFormat`'s unit style and `Intl.ListFormat` — `Intl.DurationFormat`
 * is above the browser floor. `'timer'` is what an elapsed-time counter shows:
 * always `HH:mm:ss`, each field two digits, `01:02:03` and `00:05:07`; from a
 * day on, the days stand in front as the locale's narrow unit, `1d 02:03:04`.
 * The digits are the locale's own in every style.
 *
 * A span is not an instant: no style reads a time zone, so the output is the
 * same wherever it runs. Formatting an elapsed time as a date would add the
 * display zone's offset to it.
 *
 * Whole seconds: a fraction of a second is floored in every style. Zero reads
 * `0:00`, `0 sec` and `00:00:00`. A negative span is its absolute value with
 * the locale's minus sign in front, `-5:07` and `-00:05:07`. `null`, `undefined`, an empty string and a value
 * that is not a finite number give an empty string, as `wrFormatNumber` does.
 *
 * The same output as the `wrDuration` pipe, for a string built in TypeScript.
 *
 * @example
 * ```ts
 * wrFormatDuration(5_400_000, 'en-US');           // "1:30:00"
 * wrFormatDuration(5_400_000, 'en-US', 'units');  // "1 hr 30 min"
 * wrFormatDuration(307_000, 'fr-FR', 'units');    // "5 min 7 s"
 * wrFormatDuration(3_723_000, 'en-US', 'timer');  // "01:02:03"
 * wrFormatDuration(93_784_000, 'en-US', 'timer'); // "1d 02:03:04"
 * ```
 */
export function wrFormatDuration(
  value: number | string | null | undefined,
  locale: string,
  style: WrDurationStyle = 'clock'
): string {
  if (value === null || value === undefined || (typeof value === 'string' && value.trim() === '')) return '';
  const ms = Number(typeof value === 'string' ? value.trim() : value);
  if (!Number.isFinite(ms)) return '';

  const span = Math.abs(ms);
  const body =
    style === 'units'
      ? formatUnits(span, locale)
      : style === 'timer'
        ? formatTimer(span, locale)
        : formatClock(span, locale);
  // A span that floors to zero carries no sign: `-0:00` states nothing.
  if (ms >= 0 || span < 1000) return body;

  const minus = wrIntlNumberFormat(locale)
    .formatToParts(-1)
    .find(part => part.type === 'minusSign');
  return `${minus?.value ?? '-'}${body}`;
}

/**
 * A span of milliseconds as clock digits, as units or as a timer, in
 * `wrLocale()`: the interface language of `provideWrI18n()`, or `LOCALE_ID` in
 * an app without it. See {@link wrFormatDuration} for the three styles and the
 * edge cases.
 *
 * @example
 * ```html
 * {{ 5400000 | wrDuration }}            <!-- "1:30:00"      -->
 * {{ 5400000 | wrDuration: 'units' }}   <!-- "1 hr 30 min"  -->
 * {{ 307000 | wrDuration }}             <!-- "5:07"         -->
 * {{ 3723000 | wrDuration: 'timer' }}   <!-- "01:02:03"     -->
 * ```
 */
// eslint-disable-next-line @angular-eslint/no-pipe-impure -- a pure pipe cannot follow a language switch
@Pipe({ name: 'wrDuration', pure: false })
export class WrDuration implements PipeTransform {
  private readonly locale = wrLocale();
  private readonly cached = lastText();

  transform(value: number | string | null | undefined, style: WrDurationStyle = 'clock'): string {
    const locale = this.locale();
    return this.cached([value, style, locale], () => wrFormatDuration(value, locale, style));
  }
}

export type { WrDurationStyle, WrDurationUnit } from './types';
