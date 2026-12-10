/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Injectable, Injector, Service, forwardRef, inject, runInInjectionContext } from '@angular/core';

import { wrIntlDateTimeFormat } from 'ngwr/utils';

import { wrDateLocale } from './date-locale';
import { type WrResolvedZone, wrResolveZone, wrUtcTime, wrZoneInstant, wrZoneWallTime } from './time-zone';
import { WR_DATE_INPUT, WR_DATE_TIME_ZONE } from './tokens';
import type { WrDateFormat, WrParseDateOptions } from './types';

/**
 * Bidi control marks ICU embeds in a right-to-left date pattern — ar-SA writes its
 * separator as U+200F followed by a slash. No keyboard produces one, so both the
 * pattern and the typed string drop them before they are compared.
 */
const BIDI_RE = /[\u200e\u200f\u061c\u2066-\u2069]/g;

const REGEX_META_RE = /[.*+?^${}()|[\]\\]/g;

function stripBidi(value: string): string {
  return value.replace(BIDI_RE, '');
}

function escapeRegex(value: string): string {
  return value.replace(REGEX_META_RE, '\\$&');
}

/**
 * One literal run of an `Intl` pattern, as a regex fragment.
 *
 * Whitespace inside a literal is advisory, not exact: ICU separates `02:30` from `PM`
 * with a NARROW NO-BREAK SPACE (U+202F) and no keyboard emits one, so every whitespace
 * run matches `\s*`. A literal that is nothing BUT whitespace keeps `\s+` — relaxing it
 * there would let `15 2026` also read as `152026`, which is how a lenient parser invents
 * a date nobody typed.
 */
function literalToRegex(literal: string): string {
  const text = stripBidi(literal);
  if (!text) return '';
  if (!text.trim()) return '\\s+';
  return text.split(/\s+/).map(escapeRegex).join('\\s*');
}

/**
 * Longest first, so `March` is never consumed as `Mar` with `ch` left over.
 *
 * Whitespace inside a name is loosened the way {@link literalToRegex} loosens it in a
 * literal: es and ca write the day period as `p. m.`, and V8 puts U+0020 there in
 * `format()` while `formatToParts()` — which this alternation is built from — keeps
 * U+202F, so an exact name could not read the string the same formatter printed.
 */
function alternation(names: readonly string[]): string {
  return [...new Set(names)]
    .sort((a, b) => b.length - a.length)
    .map(name => stripBidi(name).split(/\s+/u).map(escapeRegex).join('\\s*'))
    .join('|');
}

/**
 * The comparison key for a captured name: case, bidi marks and whitespace dropped, so
 * `p.m.`, `p. m.` and `p.` U+202F `m.` are one day period — the same leniency the regex
 * from {@link alternation} granted when it matched.
 */
function nameKey(name: string): string {
  return stripBidi(name).replace(/\s+/gu, '').toLowerCase();
}

/**
 * The ten digits a locale's numbering system writes, index 0 to 9 — `null` when the
 * system is algorithmic (roman, hebrew) and there is no digit-by-digit reading to do.
 */
function numeralsFor(locale: string, numberingSystem: string): readonly string[] | null {
  let formatter: Intl.NumberFormat;
  try {
    formatter = new Intl.NumberFormat(locale, { numberingSystem, useGrouping: false });
  } catch {
    return null;
  }
  const digits: string[] = [];
  for (let i = 0; i < 10; i++) {
    const digit = formatter.format(i);
    if ([...digit].length !== 1 || digits.includes(digit)) return null;
    digits.push(digit);
  }
  return digits;
}

/** A character class accepting the locale's own digits AND ASCII ones. */
function digitClass(numerals: readonly string[]): string {
  const extra = numerals
    .filter(digit => digit < '0' || digit > '9')
    .map(digit => `\\u${digit.codePointAt(0)!.toString(16).padStart(4, '0')}`)
    .join('');
  return `[0-9${extra}]`;
}

/** `١٥` to `15`, and ASCII through unchanged. `NaN` for anything else. */
function digitsToNumber(text: string, numerals: readonly string[]): number {
  let out = '';
  for (const ch of text) {
    if (ch >= '0' && ch <= '9') {
      out += ch;
      continue;
    }
    const index = numerals.indexOf(ch);
    if (index < 0) return Number.NaN;
    out += String(index);
  }
  return out ? Number(out) : Number.NaN;
}

function isAllDigits(text: string, numerals: readonly string[]): boolean {
  return text.length > 0 && !Number.isNaN(digitsToNumber(text, numerals));
}

/** What one capture group of a named-format parser holds. */
interface NamedField {
  readonly kind: 'year' | 'month' | 'monthName' | 'day' | 'hour' | 'minute' | 'second' | 'dayPeriod';
  /** Month names (12) or day-period names (`[am, pm]`), matched case-insensitively. */
  readonly names?: readonly string[];
}

interface NamedParser {
  readonly regex: RegExp;
  readonly fields: readonly NamedField[];
  readonly numerals: readonly string[];
  readonly hourCycle: string | undefined;
}

/** Everything the native adapter keeps for one locale. */
interface LocaleCache {
  readonly locale: string;
  readonly formatters: Map<string, Intl.DateTimeFormat>;
  readonly monthNames: Map<string, readonly string[]>;
  readonly namedParsers: Map<WrDateFormat, NamedParser | null>;
  numerals: readonly string[] | null;
  dayPeriods: readonly [string, string] | null;
}

/** The parts assembled into a `Date`, whatever route read them. */
interface DateParts {
  year?: number;
  month?: number;
  day?: number;
  hours?: number;
  minutes?: number;
  seconds?: number;
  hour12?: number;
  isPm?: boolean;
}

/** Regions whose week starts on Sunday in CLDR, for an engine with no `Intl.Locale` week info. */
const SUNDAY_REGIONS: ReadonlySet<string> = new Set(
  'AG AS BD BR BS BT BW BZ CA CO DM DO ET GT GU HK HN ID IL IN JM JP KE KH KR LA MH MM MO MT MX MZ NI NP PA PE PH PK PR PT PY SA SG SV TH TT TW UM US VE VI WS YE ZA ZW'.split(
    ' '
  )
);

/** Regions whose week starts on Saturday in CLDR. */
const SATURDAY_REGIONS: ReadonlySet<string> = new Set('AF BH DJ DZ EG IQ IR JO KW LY OM QA SD SY'.split(' '));

const SHORT_DATE: Intl.DateTimeFormatOptions = { year: 'numeric', month: 'numeric', day: 'numeric' };
const CLOCK: Intl.DateTimeFormatOptions = { hour: '2-digit', minute: '2-digit' };
const SECONDS: Intl.DateTimeFormatOptions = { second: '2-digit' };
/**
 * `hourCycle` rather than `hour12`. `hour12: false` leaves the engine to choose
 * between `h23` and `h24`, and some resolved it to `h24`, writing midnight as
 * `24:00`; `hour12` also overrides `hourCycle` when both are set. So the pinned
 * variants name exactly the cycle they mean.
 */
const H12: Intl.DateTimeFormatOptions = { hourCycle: 'h12' };
const H23: Intl.DateTimeFormatOptions = { hourCycle: 'h23' };

const INTL_OPTIONS: Readonly<Record<WrDateFormat, Intl.DateTimeFormatOptions>> = {
  shortDate: SHORT_DATE,
  mediumDate: { year: 'numeric', month: 'short', day: 'numeric' },
  longDate: { year: 'numeric', month: 'long', day: 'numeric' },
  time: CLOCK,
  time12h: { ...CLOCK, ...H12 },
  time24h: { ...CLOCK, ...H23 },
  timeSeconds: { ...CLOCK, ...SECONDS },
  time12hSeconds: { ...CLOCK, ...SECONDS, ...H12 },
  time24hSeconds: { ...CLOCK, ...SECONDS, ...H23 },
  shortDateTime: { ...SHORT_DATE, ...CLOCK },
  shortDateTime12h: { ...SHORT_DATE, ...CLOCK, ...H12 },
  shortDateTime24h: { ...SHORT_DATE, ...CLOCK, ...H23 },
  shortDateTimeSeconds: { ...SHORT_DATE, ...CLOCK, ...SECONDS },
  shortDateTime12hSeconds: { ...SHORT_DATE, ...CLOCK, ...SECONDS, ...H12 },
  shortDateTime24hSeconds: { ...SHORT_DATE, ...CLOCK, ...SECONDS, ...H23 },
  mediumDateTime: { year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' },
};

/** Every named key, read off the table so the two cannot disagree. */
const NAMED_KEYS: ReadonlySet<string> = new Set(Object.keys(INTL_OPTIONS));

/** Recognised tokens, longest first so `MMMM` matches before `MMM`. */
/**
 * Every token, with single-quoted runs taken FIRST so they win.
 *
 * Without that, the one-letter tokens match letters inside literal text: `'yyyy [year]'`
 * came out as `2025 [yeamr]`, because the `a` in "year" was read as the meridiem token.
 * Quote literals the way `DatePipe` and LDML do — `'at'` — and `''` for a real quote,
 * inside a run as well as outside one: `h 'o''clock'` is `6 o'clock`.
 */
const PART_RE = /'((?:[^']|'')*)'|yyyy|yy|y|MMMM|MMM|MM|M|dd|d|HH|H|hh|h|mm|ss|a/g;

/** A two-digit year in the window from 80 years before to 19 years after the current year. */
function wrExpandTwoDigitYear(n: number): number {
  const current = new Date().getFullYear();
  let year = Math.floor(current / 100) * 100 + n;
  if (year > current + 19) year -= 100;
  else if (year < current - 80) year += 100;
  return year;
}

/** A calendar date moved by `amount` months, the day clamped to the target month (31 January to 28 February). */
function shiftMonth(year: number, month: number, day: number, amount: number): [number, number, number] {
  const total = year * 12 + month + amount;
  const y = Math.floor(total / 12);
  const m = total - y * 12;
  const last = new Date(0);
  last.setUTCFullYear(y, m + 1, 0);
  return [y, m, Math.min(day, last.getUTCDate())];
}

/** The text a quoted run stands for: `''` alone is one quote, and so is `''` inside a run. */
function unquote(quoted: string): string {
  return quoted === '' ? "'" : quoted.replaceAll("''", "'");
}

function pad(n: number, width = 2): string {
  return String(Math.abs(n)).padStart(width, '0');
}

/** Whether `value` is one of the shared named format keys. */
function wrIsNamedFormat(value: string): value is WrDateFormat {
  return NAMED_KEYS.has(value);
}

/**
 * `digits` is a character class rather than `\d`, and it always accepts ASCII as well as
 * the locale's own numerals. The token formatter WRITES ASCII, so the round trip never
 * needed more — but a reader on an Arabic keyboard types `١٥` into the same field, and
 * `\d` made that silently unparseable with no feedback anywhere.
 */
function tokenToRegex(token: string, digits: string): string {
  switch (token) {
    case 'yyyy':
      return `(${digits}{4})`;
    case 'yy':
      return `(${digits}{2})`;
    case 'y':
      return `(${digits}{1,6})`;
    case 'MM':
    case 'dd':
    case 'HH':
    case 'hh':
    case 'mm':
    case 'ss':
      return `(${digits}{2})`;
    case 'M':
    case 'd':
    case 'H':
    case 'h':
      return `(${digits}{1,2})`;
    case 'a':
      return '(am|pm|AM|PM)';
    default:
      return '(.+)';
  }
}

/**
 * Abstraction over a date object so the calendar, date picker and time picker
 * can work with `Date` or any other library a consumer prefers — without
 * changing component code.
 *
 * Injected with nothing provided it is {@link WrNativeDateAdapter} (native
 * `Date`, `Intl.DateTimeFormat`, the locale from {@link wrDateLocale}), so the
 * date components need no provider. For another library, subclass this,
 * decorate the subclass with `@Service()` and register it via
 * `provideWr(withDates({ adapter: MyAdapter }))`. An undecorated subclass still
 * resolves, but Angular warns in dev mode that it inherits this class's
 * injectable definition.
 *
 * Used as both the type and the DI token — `inject(WrDateAdapter)` works
 * directly thanks to Angular's class-as-token resolution.
 *
 * Every "mutating" method (`addX`, `setTime`) returns a **new** value;
 * adapters never mutate in place so consumers can pass dates around safely.
 */
@Injectable({
  providedIn: 'root',
  // The native subclass is declared further down this module, so it is reached
  // through a `forwardRef` — the shape Angular's own `DomSanitizer` has. Both
  // classes share the module because a base importing the file that extends it
  // is a cycle that fails at evaluation. `@Injectable` rather than
  // `@Service({ factory })`: a `@Service` factory ignores the type it is asked
  // to build, so an undecorated subclass passed to `withDates()` would
  // quietly come back as the native adapter instead of itself.
  // eslint-disable-next-line @angular-eslint/no-forward-ref
  useExisting: forwardRef(() => WrNativeDateAdapter),
})
export abstract class WrDateAdapter<TDate = Date> {
  // Construction & identity

  /** Current moment. */
  abstract today(): TDate;

  /** Defensive clone — must return an independent value, never the same reference. */
  abstract clone(date: TDate): TDate;

  /** Build a date from year / month (0-based) / day. */
  abstract createDate(year: number, month: number, day: number): TDate;

  /** `false` for `NaN` / invalid input. */
  abstract isValid(date: TDate): boolean;

  // Accessors

  abstract getYear(date: TDate): number;
  /** `0` (January) – `11` (December). */
  abstract getMonth(date: TDate): number;
  /** Day of the month, `1`-`31`. */
  abstract getDate(date: TDate): number;
  /** `0` (Sunday) – `6` (Saturday). */
  abstract getDayOfWeek(date: TDate): number;
  abstract getDaysInMonth(date: TDate): number;
  abstract getHours(date: TDate): number;
  abstract getMinutes(date: TDate): number;
  abstract getSeconds(date: TDate): number;

  // Immutable math

  abstract addYears(date: TDate, amount: number): TDate;
  abstract addMonths(date: TDate, amount: number): TDate;
  abstract addDays(date: TDate, amount: number): TDate;
  /** Returns a new date with the time portion replaced. */
  abstract setTime(date: TDate, hours: number, minutes: number, seconds: number): TDate;

  // Comparison

  abstract isSameDay(a: TDate, b: TDate): boolean;
  abstract isSameMonth(a: TDate, b: TDate): boolean;
  /** Negative if `a < b`, positive if `a > b`, zero if equal (compared at day precision). */
  abstract compareDate(a: TDate, b: TDate): number;

  /**
   * Convenience used by the calendar's range UI. Inclusive on both ends.
   * Implementation can stay on the base class because it delegates to
   * `compareDate`.
   */
  isWithinRange(date: TDate, start: TDate, end: TDate): boolean {
    return this.compareDate(date, start) >= 0 && this.compareDate(date, end) <= 0;
  }

  // Formatting / parsing

  /**
   * Format a date. Accepts either a named {@link WrDateFormat} key (which the
   * adapter resolves locale-aware) or a raw format string (`'dd.MM.yyyy'`).
   *
   * **Every named key is part of the contract**, the time variants included:
   * `time12h` / `time24h` pin the hour cycle, `timeSeconds` adds seconds, and the
   * same suffixes apply to `shortDateTime` (see {@link WrDateFormat}). The date
   * picker asks for them from its `timeFormat` and `showSeconds` inputs, so an
   * adapter that treats one as a raw pattern prints its letters into the field.
   * v15 added them; an adapter written for v14 has to handle them.
   *
   * Supported tokens for raw strings: `yyyy`, `yy` (parsed into the window from 80 years
   * before to 19 years after the current year, so `85` is 1985 and `30` is 2030 in 2026),
   * `y` (the full year, as
   * `DatePipe` reads it: `d MMM y`), `MMMM`, `MMM`, `MM`, `M`,
   * `dd`, `d`, `HH`, `H`, `hh`, `h`, `mm`, `ss`, `a` (the locale's day-period
   * marker — `PM`, `م`, `午後`).
   *
   * `MMMM` / `MMM` take the form the language uses in the position the pattern
   * puts them: beside a day token a case language declines the month (ru writes
   * `15 марта`, not `15 март`), and on their own they stay nominative, which is
   * what a calendar heading wants.
   */
  abstract format(date: TDate, formatKeyOrString: WrDateFormat | (string & {})): string;

  /**
   * Parse a string into a date. Returns `null` when parsing fails. Accepts
   * the same `formatKeyOrString` set as {@link format}.
   *
   * **The round trip is a contract, not an aspiration**: whatever {@link format}
   * writes for a given key, `parse` reads back to the same date. A caller relies
   * on it every keystroke — the picker re-parses what it printed — and returning
   * `null` is how an adapter refuses, which leaves the caller's committed value
   * exactly as it was.
   */
  abstract parse(value: string, formatKeyOrString: WrDateFormat | (string & {})): TDate | null;

  /**
   * This adapter for instants: every accessor, `createDate`, the math, `format`
   * and `parse` read a date on the wall clock of the display time zone
   * (`withDates({ timeZone })`) instead of the browser's. The adapter itself
   * keeps reading the browser's zone, because a calendar day has no zone: the
   * 12th picked in a date-only field is the 12th wherever it is shown.
   *
   * `wrDate`, `wr-date-stamp` and the pickers' modes with a time ask for it.
   * The base class returns itself, so an adapter that does not override this
   * shows every date in the browser's zone.
   */
  zoned(): WrDateAdapter<TDate> {
    return this;
  }

  /**
   * What `format` writes in besides its arguments, as one string: the locale,
   * and the time zone on the {@link zoned} adapter. Equal keys mean equal
   * output, so a caller that keeps a formatted string compares keys instead of
   * formatting again. The native adapter reads its signals here: called in a
   * template, a `computed` or an `effect`, it re-runs them when either moves.
   */
  displayKey(): string {
    return '';
  }

  /**
   * How `wrDate`, `wrFormatDate` and `wr-date-stamp` read a backend value
   * before this adapter formats it: the `epochUnit` and `zonelessIn` of
   * `withDates()`, and the display zone. The base class returns nothing, which
   * is epoch milliseconds and the browser's zone; an adapter of your own
   * returns `inject(WR_DATE_INPUT)` and its zone to honour the options.
   */
  parseOptions(): WrParseDateOptions {
    return {};
  }

  // Locale info

  /** `0` Sunday, `1` Monday — locale-dependent. */
  abstract getFirstDayOfWeek(): number;

  /**
   * How many days of the new year a week needs to be its week 1, `1` to `7`,
   * for `wrWeekOfYear`, `wrWeekStart` and the date picker's `week` mode. `4` is
   * the ISO rule, the week holding 4 January, in every locale. Override it to
   * count another way: `1` makes the week holding 1 January week 1, as US
   * calendars do, and `7` the first full week.
   *
   * @example
   * ```ts
   * class UsWeeksAdapter extends WrNativeDateAdapter {
   *   override getMinimalDaysInFirstWeek(): number {
   *     return 1;
   *   }
   * }
   *
   * provideWr(withDates({ adapter: UsWeeksAdapter }));
   * ```
   */
  getMinimalDaysInFirstWeek(): number {
    return 4;
  }

  /** Names ordered from `getFirstDayOfWeek()` onwards. Length 7. */
  abstract getDayOfWeekNames(style: 'narrow' | 'short' | 'long'): readonly string[];

  /** Names from January (index `0`) to December (`11`). Length 12. */
  abstract getMonthNames(style: 'narrow' | 'short' | 'long'): readonly string[];
}

/**
 * Reference {@link WrDateAdapter} implementation backed by the native `Date`
 * object and `Intl.DateTimeFormat`. Zero external dependencies, the only
 * adapter ngwr ships, and what `inject(WrDateAdapter)` returns when nothing is
 * provided. An app that needs timezone-aware math or richer parsing subclasses
 * {@link WrDateAdapter} over its own date library instead.
 */
@Service()
export class WrNativeDateAdapter extends WrDateAdapter<Date> {
  private readonly localeSource = wrDateLocale();
  private cache: LocaleCache | null = null;

  /**
   * What is kept for the current locale, and the locale with it. A signal read,
   * so what formats in a reactive context follows a language switch; the switch
   * drops everything kept for the locale before it.
   */
  private caches(): LocaleCache {
    const locale = this.localeSource();
    if (this.cache?.locale !== locale) {
      this.cache = {
        locale,
        formatters: new Map(),
        monthNames: new Map(),
        namedParsers: new Map(),
        numerals: null,
        dayPeriods: null,
      };
    }
    return this.cache;
  }

  private get locale(): string {
    return this.caches().locale;
  }

  private readonly zoneSource = inject(WR_DATE_TIME_ZONE);
  private readonly injector = inject(Injector);

  /** Whether this instance is the one {@link zoned} hands out. */
  private zonal = false;
  private zonedSelf: WrNativeDateAdapter | null = null;

  /**
   * A second instance of the same class, so an app's subclass keeps its
   * overrides. With no `timeZone` option at all it is this instance.
   */
  override zoned(): WrDateAdapter<Date> {
    if (this.zonal || !this.zoneSource) return this;
    this.zonedSelf ??= runInInjectionContext(this.injector, () => {
      const zoned = new (this.constructor as new () => WrNativeDateAdapter)();
      zoned.zonal = true;
      return zoned;
    });
    return this.zonedSelf;
  }

  override displayKey(): string {
    return `${this.locale}|${this.zonal ? (this.zone()?.id ?? '') : ''}`;
  }

  private readonly input = inject(WR_DATE_INPUT);

  override parseOptions(): WrParseDateOptions {
    return { ...this.input, timeZone: this.zoneSource?.() ?? null };
  }

  private zone(): WrResolvedZone | null {
    return wrResolveZone(this.zoneSource?.());
  }

  private wallZone: WrResolvedZone | null = null;
  private readonly walls = new Map<number, number>();

  /**
   * The date on the display zone's wall clock, as a `Date` read with the UTC
   * getters, or `null` on the adapter that reads the browser's zone. Reading a
   * named zone costs an `Intl` call and a month grid asks for the same day many
   * times over, so those are kept.
   */
  private wall(date: Date): Date | null {
    if (!this.zonal) return null;
    const zone = this.zone();
    const time = date.getTime();
    if (zone?.kind !== 'iana' || Number.isNaN(time)) return new Date(wrZoneWallTime(time, zone));
    if (this.wallZone !== zone || this.walls.size > 512) {
      this.walls.clear();
      this.wallZone = zone;
    }
    let wall = this.walls.get(time);
    if (wall === undefined) {
      wall = wrZoneWallTime(time, zone);
      this.walls.set(time, wall);
    }
    return new Date(wall);
  }

  /** The instant a wall clock from {@link wall} names. */
  private instant(wall: Date): Date {
    return new Date(wrZoneInstant(wall.getTime(), this.zone()));
  }

  // Construction & identity

  today(): Date {
    return new Date();
  }

  clone(date: Date): Date {
    return new Date(date.getTime());
  }

  createDate(year: number, month: number, day: number): Date {
    if (this.zonal) return this.instant(new Date(wrUtcTime(year, month, day)));
    // Native Date constructor with year < 100 maps to 1900 + year unless we explicitly setFullYear.
    const d = new Date(year, month, day);
    if (year >= 0 && year < 100) d.setFullYear(year);
    return d;
  }

  isValid(date: Date): boolean {
    return date instanceof Date && !Number.isNaN(date.getTime());
  }

  // Accessors

  getYear(date: Date): number {
    return this.wall(date)?.getUTCFullYear() ?? date.getFullYear();
  }

  getMonth(date: Date): number {
    return this.wall(date)?.getUTCMonth() ?? date.getMonth();
  }

  getDate(date: Date): number {
    return this.wall(date)?.getUTCDate() ?? date.getDate();
  }

  getDayOfWeek(date: Date): number {
    return this.wall(date)?.getUTCDay() ?? date.getDay();
  }

  getDaysInMonth(date: Date): number {
    return new Date(this.getYear(date), this.getMonth(date) + 1, 0).getDate();
  }

  getHours(date: Date): number {
    return this.wall(date)?.getUTCHours() ?? date.getHours();
  }

  getMinutes(date: Date): number {
    return this.wall(date)?.getUTCMinutes() ?? date.getMinutes();
  }

  getSeconds(date: Date): number {
    return this.wall(date)?.getUTCSeconds() ?? date.getSeconds();
  }

  // Immutable math

  addYears(date: Date, amount: number): Date {
    return this.addMonths(date, amount * 12);
  }

  addMonths(date: Date, amount: number): Date {
    const wall = this.wall(date);
    if (wall) {
      wall.setUTCFullYear(...shiftMonth(wall.getUTCFullYear(), wall.getUTCMonth(), wall.getUTCDate(), amount));
      return this.instant(wall);
    }
    // Year, month and day in one call: a step through day 1 can land on a midnight that
    // daylight saving skips, and the hour moves.
    const d = this.clone(date);
    d.setFullYear(...shiftMonth(d.getFullYear(), d.getMonth(), d.getDate(), amount));
    return d;
  }

  addDays(date: Date, amount: number): Date {
    // A calendar day, not 86 400 000 ms. Where daylight saving applies a day can be 23 or
    // 25 hours long, so millisecond arithmetic drifts the wall clock and — across an
    // autumn change — lands back on the same calendar date, which makes a month grid
    // repeat a day and lose one. Not observable in a fixed-offset timezone, which is why
    // the reason lives here rather than only in a test.
    const wall = this.wall(date);
    if (wall) {
      wall.setUTCDate(wall.getUTCDate() + amount);
      return this.instant(wall);
    }
    const d = this.clone(date);
    d.setDate(d.getDate() + amount);
    return d;
  }

  setTime(date: Date, hours: number, minutes: number, seconds: number): Date {
    const wall = this.wall(date);
    if (wall) {
      wall.setUTCHours(hours, minutes, seconds, 0);
      return this.instant(wall);
    }
    const d = this.clone(date);
    d.setHours(hours, minutes, seconds, 0);
    return d;
  }

  // Comparison

  isSameDay(a: Date, b: Date): boolean {
    return this.compareDate(a, b) === 0;
  }

  isSameMonth(a: Date, b: Date): boolean {
    return this.getYear(a) === this.getYear(b) && this.getMonth(a) === this.getMonth(b);
  }

  compareDate(a: Date, b: Date): number {
    const ay = this.getYear(a);
    const by = this.getYear(b);
    if (ay !== by) return ay - by;
    const am = this.getMonth(a);
    const bm = this.getMonth(b);
    if (am !== bm) return am - bm;
    return this.getDate(a) - this.getDate(b);
  }

  // Formatting / parsing

  // `(string & {})` keeps autocomplete for the WrDateFormat literals
  // while still accepting any other string as a raw token pattern.
  format(date: Date, formatKeyOrString: WrDateFormat | (string & {})): string {
    if (wrIsNamedFormat(formatKeyOrString)) {
      if (Number.isNaN(date.getTime())) return '';
      const wall = this.wall(date);
      return wall ? this.intl(formatKeyOrString, true).format(wall) : this.intl(formatKeyOrString).format(date);
    }
    return this.formatWithTokens(date, formatKeyOrString);
  }

  /**
   * Read back what {@link format} wrote.
   *
   * A named format used to delegate to `new Date(raw)`, which understands only
   * Anglo-American forms — so the field could not read its own output anywhere else.
   * `new Date('15.3.2026')` and `new Date('14:30')` are both `Invalid Date`, while
   * `new Date('1')` is 1 January 2001: retyping a de-DE date committed the year 2001 on
   * the first keystroke and then refused every one after it, and `mode="time"` collapsed
   * to midnight in EVERY locale, en-US included. The named branch now builds its parser
   * from the SAME `Intl.DateTimeFormat` that printed the string, so the round trip holds
   * by construction rather than by luck.
   *
   * Returns `null` rather than a guess whenever the string does not match — the caller's
   * committed value is then left exactly as it was, which is the contract
   * `wr-input-number` follows for unparseable text.
   */
  parse(value: string, formatKeyOrString: WrDateFormat | (string & {})): Date | null {
    const raw = value?.trim();
    if (!raw) return null;

    if (wrIsNamedFormat(formatKeyOrString)) {
      return this.parseNamed(raw, formatKeyOrString);
    }

    return this.parseWithTokens(raw, formatKeyOrString);
  }

  // Locale info

  getFirstDayOfWeek(): number {
    // `getWeekInfo()` is the standard method, `weekInfo` the getter older Chromium
    // ships instead. Neither is in the TS lib types, so we probe at runtime.
    let region: string | undefined;
    try {
      const locale = new Intl.Locale(this.locale) as unknown as {
        getWeekInfo?: () => { firstDay: number };
        weekInfo?: { firstDay: number };
        maximize(): { region?: string };
      };
      const info = locale.getWeekInfo?.() ?? locale.weekInfo;
      if (info && typeof info.firstDay === 'number') {
        // Intl uses 1 (Mon) – 7 (Sun); we use 0 (Sun) – 6 (Sat).
        return info.firstDay % 7;
      }
      region = locale.maximize().region;
    } catch {
      // Browser doesn't support Intl.Locale or week info — fall through.
    }
    // Firefox and Chromium before 130 have no week info: go by the region, with
    // the CLDR first days. A bare `en` maximizes to US.
    // Only the language part counts: a singleton such as `u` opens the extensions, whose
    // keys (`ca`, `nu`) are not regions.
    if (!region) {
      for (const part of this.locale.split(/[-_]/).slice(1)) {
        if (part.length === 1) break;
        if (/^[a-z]{2}$/i.test(part)) {
          region = part.toUpperCase();
          break;
        }
      }
    }
    if (region && SUNDAY_REGIONS.has(region)) return 0;
    if (region && SATURDAY_REGIONS.has(region)) return 6;
    return 1;
  }

  /**
   * One `Intl.DateTimeFormat` per named format, built once.
   *
   * Constructing one is the expensive part of `format()`, and this adapter is
   * called per CELL: `wr-event-calendar` builds an `aria-label` for every time
   * slot on every day, so a week view asked for hundreds of identical
   * formatters. They are kept per locale, in {@link caches}.
   */

  /**
   * Every `Intl` call this adapter makes pins `calendar: 'gregory'`, and that is a
   * correctness fix rather than a preference.
   *
   * The value type is a JS `Date`, every accessor on this class (`getYear`,
   * `getMonth`, `getDate`) is Gregorian, `createDate` builds a Gregorian date and the
   * calendar grid draws Gregorian months. A locale whose DEFAULT calendar is something
   * else — `fa-IR` resolves to `persian`, `th-TH` to `buddhist`, `ar-SA` to
   * `islamic-umalqura` in several engines — printed a field the grid beside it could
   * never agree with (`۱۴۰۴/۱۲/۲۴` over a grid headed 2026), and no parser can turn
   * that back into the `Date` it came from. Pinning the calendar makes format and parse
   * describe the same one.
   */
  private intlOptions(options: Intl.DateTimeFormatOptions): Intl.DateTimeFormatOptions {
    return { ...options, calendar: 'gregory' };
  }

  /** `utc` is the formatter a wall clock from {@link wall} is printed with. */
  private intl(key: WrDateFormat, utc = false): Intl.DateTimeFormat {
    const { locale, formatters } = this.caches();
    const cacheKey = utc ? `utc:${key}` : key;
    let found = formatters.get(cacheKey);
    if (!found) {
      const options = this.intlOptions(INTL_OPTIONS[key]);
      found = new Intl.DateTimeFormat(locale, utc ? { ...options, timeZone: 'UTC' } : options);
      formatters.set(cacheKey, found);
    }
    return found;
  }

  getDayOfWeekNames(style: 'narrow' | 'short' | 'long'): readonly string[] {
    // UTC on both sides: a shared formatter keeps the zone it was built in, and the host zone can change.
    const formatter = wrIntlDateTimeFormat(this.locale, { ...this.intlOptions({ weekday: style }), timeZone: 'UTC' });
    const first = this.getFirstDayOfWeek();
    // Sunday 7 Jan 2024, then seven days on.
    const base = Date.UTC(2024, 0, 7);
    const out: string[] = [];
    for (let i = 0; i < 7; i++) {
      out.push(formatter.format(base + ((first + i) % 7) * 86_400_000));
    }
    return out;
  }

  /**
   * Month names in the STANDALONE (nominative) form — what a calendar heading wants.
   * Inside a date the same name often declines; {@link monthNames} serves that form to
   * the token formatter, and this method deliberately keeps the heading one.
   */
  getMonthNames(style: 'narrow' | 'short' | 'long'): readonly string[] {
    return this.monthNames(style, 'standalone');
  }

  /** The locale's own ten digits, cached — empty when its system is algorithmic. */
  private localeNumerals(): readonly string[] {
    const cache = this.caches();
    cache.numerals ??=
      numeralsFor(cache.locale, new Intl.NumberFormat(cache.locale).resolvedOptions().numberingSystem) ?? [];
    return cache.numerals;
  }

  /**
   * `[am, pm]` as the LOCALE writes them — `PM`, `م`, `午後`.
   *
   * The `a` token used to return a hard-coded lowercase `pm`, byte for byte identical in
   * every locale, which made it the one token in the pattern language that could not be
   * localised at all. `Intl` is the source rather than the i18n catalog because
   * `ngwr/date` deliberately depends on nothing: the panel next to it reads
   * `datePicker.am` / `datePicker.pm`, so an app that wants its own wording overrides it
   * there and passes a 24-hour pattern here.
   */
  private dayPeriods(): readonly [string, string] {
    const cache = this.caches();
    if (cache.dayPeriods) return cache.dayPeriods;
    let periods: [string, string] = ['AM', 'PM'];
    try {
      const formatter = new Intl.DateTimeFormat(cache.locale, this.intlOptions({ hour: 'numeric', hour12: true }));
      const read = (hour: number): string =>
        formatter.formatToParts(new Date(2024, 0, 15, hour)).find(p => p.type === 'dayPeriod')?.value ?? '';
      const [am, pm] = [read(9), read(21)];
      if (am && pm && am !== pm) periods = [am, pm];
    } catch {
      // No `Intl` day period for this locale — the English pair stays.
    }
    cache.dayPeriods = periods;
    return periods;
  }

  /**
   * `context: 'format'` asks `Intl` for the month name as it appears BESIDE A DAY, which
   * is where a case language stops using the nominative: ru writes `15 марта`, not
   * `15 март`, and fi writes `maaliskuuta`, not `maaliskuu`. The name comes out of a
   * `{ day, month }` formatter's parts, because a `{ month }` formatter alone can only
   * ever answer with the standalone form.
   *
   * Some locales write the month NUMERICALLY in that position — fi abbreviates `15.3.`,
   * ja writes `3` with `月` as a separate literal — and there the standalone name is the
   * only name there is, so a purely numeric answer falls back to it. Without that guard
   * `dd MMMM yyyy` would render `15 3 2026` in Japanese.
   */
  private monthNames(style: 'narrow' | 'short' | 'long', context: 'standalone' | 'format'): readonly string[] {
    const { locale, monthNames } = this.caches();
    const cacheKey = `${style}:${context}`;
    const cached = monthNames.get(cacheKey);
    if (cached) return cached;

    const standaloneFormatter = new Intl.DateTimeFormat(locale, this.intlOptions({ month: style }));
    const standalone: string[] = [];
    for (let i = 0; i < 12; i++) standalone.push(standaloneFormatter.format(new Date(2024, i, 15)));

    let out: readonly string[] = standalone;
    if (context === 'format') {
      const numerals = numeralsFor(locale, standaloneFormatter.resolvedOptions().numberingSystem) ?? [];
      const inDate = new Intl.DateTimeFormat(locale, this.intlOptions({ day: 'numeric', month: style }));
      out = standalone.map((name, i) => {
        const part = inDate.formatToParts(new Date(2024, i, 15)).find(p => p.type === 'month')?.value;
        if (!part || isAllDigits(part, numerals)) return name;
        return part;
      });
    }

    monthNames.set(cacheKey, out);
    return out;
  }

  // Internals: token-based format / parse

  /** Whether a token pattern also writes the day, which decides the month's form. */
  private hasDayToken(pattern: string): boolean {
    let found = false;
    pattern.replace(PART_RE, (part: string, quoted?: string) => {
      if (quoted === undefined && (part === 'd' || part === 'dd')) found = true;
      return part;
    });
    return found;
  }

  private formatWithTokens(date: Date, pattern: string): string {
    const wall = this.wall(date);
    const year = wall ? wall.getUTCFullYear() : date.getFullYear();
    const month = wall ? wall.getUTCMonth() : date.getMonth();
    const day = wall ? wall.getUTCDate() : date.getDate();
    const hours24 = wall ? wall.getUTCHours() : date.getHours();
    const hours12 = hours24 % 12 === 0 ? 12 : hours24 % 12;
    const minutes = wall ? wall.getUTCMinutes() : date.getMinutes();
    const seconds = wall ? wall.getUTCSeconds() : date.getSeconds();
    // A pattern that writes the day wants the month declined for that position — `MMMM`
    // used to hand `15 март 2026` to a Russian field, which reads as machine output.
    const context = this.hasDayToken(pattern) ? 'format' : 'standalone';
    const monthNames = this.monthNames('long', context);
    const monthShort = this.monthNames('short', context);

    return pattern.replace(PART_RE, (part, quoted?: string) => {
      // A quoted run is emitted as-is; `''` is how a single quote is written.
      if (quoted !== undefined) return unquote(quoted);
      const token = part;
      switch (token) {
        case 'yyyy':
          return pad(year, 4);
        case 'yy':
          return pad(year % 100, 2);
        case 'y':
          return String(year);
        case 'MMMM':
          return monthNames[month] ?? '';
        case 'MMM':
          return monthShort[month] ?? '';
        case 'MM':
          return pad(month + 1);
        case 'M':
          return String(month + 1);
        case 'dd':
          return pad(day);
        case 'd':
          return String(day);
        case 'HH':
          return pad(hours24);
        case 'H':
          return String(hours24);
        case 'hh':
          return pad(hours12);
        case 'h':
          return String(hours12);
        case 'mm':
          return pad(minutes);
        case 'ss':
          return pad(seconds);
        case 'a':
          return this.dayPeriods()[hours24 < 12 ? 0 : 1];
      }
      return token;
    });
  }

  private parseWithTokens(value: string, pattern: string): Date | null {
    const tokens: string[] = [];
    // Both forms are accepted on the way IN: the formatter writes the declined one beside
    // a day (`15 марта`), and a heading or an older stored string carries the nominative.
    const monthLong = [this.monthNames('long', 'format'), this.monthNames('long', 'standalone')];
    const monthShort = [this.monthNames('short', 'format'), this.monthNames('short', 'standalone')];
    const numerals = this.localeNumerals();
    const digits = digitClass(numerals);
    const escaped = pattern.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = escaped.replace(PART_RE, (part, quoted?: string) => {
      if (quoted !== undefined) {
        // Literal text matches itself and captures nothing, so the token indices stay
        // aligned with the groups below.
        return unquote(quoted);
      }
      tokens.push(part);
      // `a` is the one token whose text is locale-dependent, so its alternation is built
      // here rather than in the pure `tokenToRegex`: the marker this adapter now PRINTS
      // has to be one the same adapter can read.
      if (part === 'a') return `(${alternation([...this.dayPeriods(), 'am', 'pm'])})`;
      return tokenToRegex(part, digits);
    });

    const match = new RegExp(`^${regex}$`, 'i').exec(value);
    if (!match) return null;

    const parts: DateParts = {};

    for (let i = 0; i < tokens.length; i++) {
      const token = tokens[i];
      const raw = match[i + 1];
      const n = digitsToNumber(raw, numerals);
      switch (token) {
        case 'yyyy':
        case 'y':
          parts.year = n;
          break;
        case 'yy':
          parts.year = wrExpandTwoDigitYear(n);
          break;
        case 'MM':
        case 'M':
          parts.month = n - 1;
          break;
        case 'MMM':
        case 'MMMM': {
          const sets = token === 'MMM' ? monthShort : monthLong;
          const wanted = nameKey(raw);
          const found = sets.map(names => names.findIndex(name => nameKey(name) === wanted)).find(index => index >= 0);
          if (found === undefined) return null;
          parts.month = found;
          break;
        }
        case 'dd':
        case 'd':
          parts.day = n;
          break;
        case 'HH':
        case 'H':
          parts.hours = n;
          break;
        case 'hh':
        case 'h':
          parts.hour12 = n;
          break;
        case 'mm':
          parts.minutes = n;
          break;
        case 'ss':
          parts.seconds = n;
          break;
        case 'a': {
          const marker = nameKey(raw);
          parts.isPm = marker === 'pm' || marker === nameKey(this.dayPeriods()[1]);
          break;
        }
      }
    }

    return this.compose(parts);
  }

  /**
   * Build the parser for one named format out of the very formatter that prints it.
   *
   * `formatToParts` is the only honest source for a locale's field ORDER and its
   * literals — ru writes `dd.MM.y` with a two-digit month while its own
   * `{ month: 'numeric' }` request says one digit, ja puts the year first, and ar-SA
   * separates fields with U+200F. Names (a month, AM/PM) become an alternation of the
   * real strings; numbers accept the locale's digits AND ASCII, because a physical
   * keyboard produces the latter whatever the display shows.
   *
   * Returns `null` — meaning "this format cannot be read back" — rather than guessing,
   * for a field type nothing here asks for (an era, a weekday) or a numbering system
   * with no digit-by-digit reading (roman numerals). `parse` then refuses, which leaves
   * the caller's committed value untouched.
   */
  private buildNamedParser(key: WrDateFormat): NamedParser | null {
    const formatter = this.intl(key);
    const resolved = formatter.resolvedOptions();
    const numerals = numeralsFor(this.locale, resolved.numberingSystem);
    if (!numerals) return null;
    const digits = digitClass(numerals);

    // Distinct values in every field, so nothing below can read one field's reference
    // value out of another's position.
    const reference = new Date(2024, 0, 15, 13, 45, 56);
    const fields: NamedField[] = [];
    const fragments: { readonly source: string; readonly literal: boolean }[] = [];

    for (const part of formatter.formatToParts(reference)) {
      switch (part.type) {
        case 'literal':
          fragments.push({ source: literalToRegex(part.value), literal: true });
          break;
        case 'year':
          fields.push({ kind: 'year' });
          // Exactly two digits or exactly four — the shapes a year is actually written
          // in. `{1,4}` would let the third keystroke of `15.3.2026` read as the year 2
          // and commit it, which is a smaller version of the defect this replaces.
          fragments.push({ source: `(${digits}{2}|${digits}{4})`, literal: false });
          break;
        case 'month': {
          const names = this.namedMonthNames(formatter);
          if (names.every(name => isAllDigits(name, numerals))) {
            fields.push({ kind: 'month' });
            fragments.push({ source: `(${digits}{1,2})`, literal: false });
          } else {
            fields.push({ kind: 'monthName', names });
            fragments.push({ source: `(${alternation(names)})`, literal: false });
          }
          break;
        }
        case 'day':
          fields.push({ kind: 'day' });
          fragments.push({ source: `(${digits}{1,2})`, literal: false });
          break;
        case 'hour':
          fields.push({ kind: 'hour' });
          fragments.push({ source: `(${digits}{1,2})`, literal: false });
          break;
        case 'minute':
          fields.push({ kind: 'minute' });
          fragments.push({ source: `(${digits}{1,2})`, literal: false });
          break;
        case 'second':
          fields.push({ kind: 'second' });
          fragments.push({ source: `(${digits}{1,2})`, literal: false });
          break;
        case 'dayPeriod': {
          const names = this.dayPeriodNames(formatter);
          fields.push({ kind: 'dayPeriod', names });
          fragments.push({ source: `(${alternation(names)})`, literal: false });
          break;
        }
        default:
          return null;
      }
    }

    if (!fields.length) return null;

    // A trailing literal is optional. ru's medium date ends ` г.` and fi's short date
    // ends with a bare `.`; someone retyping the field types the fields and stops, and
    // refusing that would reintroduce the very "cannot read its own output" defect for
    // the one part of the string that carries no information.
    const source = fragments
      .map((fragment, i) =>
        i === fragments.length - 1 && fragment.literal && fragment.source ? `(?:${fragment.source})?` : fragment.source
      )
      .join('');

    return { regex: new RegExp(`^${source}$`, 'iu'), fields, numerals, hourCycle: resolved.hourCycle };
  }

  /** The twelve month strings THIS formatter writes, in its own style and context. */
  private namedMonthNames(formatter: Intl.DateTimeFormat): readonly string[] {
    const out: string[] = [];
    for (let i = 0; i < 12; i++) {
      out.push(formatter.formatToParts(new Date(2024, i, 15)).find(p => p.type === 'month')?.value ?? '');
    }
    return out;
  }

  /** `[am, pm]` as THIS formatter writes them — `ص` / `م` in Arabic, not AM / PM. */
  private dayPeriodNames(formatter: Intl.DateTimeFormat): readonly string[] {
    const read = (hour: number): string =>
      formatter.formatToParts(new Date(2024, 0, 15, hour, 30)).find(p => p.type === 'dayPeriod')?.value ?? '';
    return [read(9), read(21)];
  }

  private parseNamed(raw: string, key: WrDateFormat): Date | null {
    const { namedParsers } = this.caches();
    let parser = namedParsers.get(key);
    if (parser === undefined) {
      parser = this.buildNamedParser(key);
      namedParsers.set(key, parser);
    }
    if (!parser) return null;

    const match = parser.regex.exec(stripBidi(raw));
    if (!match) return null;

    const parts: DateParts = {};
    const twelveHour = parser.fields.some(field => field.kind === 'dayPeriod');

    for (let i = 0; i < parser.fields.length; i++) {
      const field = parser.fields[i];
      const captured = match[i + 1] ?? '';
      if (field.kind === 'monthName' || field.kind === 'dayPeriod') {
        const wanted = nameKey(captured);
        const index = (field.names ?? []).findIndex(name => nameKey(name) === wanted);
        if (index < 0) return null;
        if (field.kind === 'monthName') parts.month = index;
        else parts.isPm = index === 1;
        continue;
      }

      const n = digitsToNumber(captured, parser.numerals);
      if (Number.isNaN(n)) return null;
      switch (field.kind) {
        case 'year':
          // Two digits read as the `yy` token reads them; `1/5/25` cleans up to 2025.
          parts.year = captured.length <= 2 ? wrExpandTwoDigitYear(n) : n;
          break;
        case 'month':
          parts.month = n - 1;
          break;
        case 'day':
          parts.day = n;
          break;
        case 'hour':
          if (twelveHour) parts.hour12 = n;
          // `hourCycle: 'h24'` numbers midnight 24 rather than 0.
          else parts.hours = n === 24 && parser.hourCycle === 'h24' ? 0 : n;
          break;
        case 'minute':
          parts.minutes = n;
          break;
        case 'second':
          parts.seconds = n;
          break;
      }
    }

    return this.compose(parts);
  }

  /**
   * Assemble whatever was read into a `Date`, or refuse.
   *
   * `new Date(2025, 12, 45)` does not fail — it rolls forward into the next year — and
   * `isValid` is happy with the result, so a text field used to turn nonsense into a
   * confident wrong answer. The clock parts are range-checked directly; the month and the
   * day are checked by comparing what came back, which catches every rollover including a
   * month of 12 or -1.
   */
  private compose(parts: DateParts): Date | null {
    const now = new Date();
    const year = parts.year ?? this.getYear(now);
    const month = parts.month ?? this.getMonth(now);

    let hours = parts.hours ?? 0;
    if (parts.hour12 !== undefined) hours = (parts.hour12 % 12) + (parts.isPm ? 12 : 0);
    const minutes = parts.minutes ?? 0;
    const seconds = parts.seconds ?? 0;
    if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59 || seconds < 0 || seconds > 59) return null;

    // A time-only format carries no date, and the date it should imply is TODAY — the
    // previous default was 1 January, so a picker in `mode="time"` moved the model back
    // to New Year's Day as a side effect of reading a clock. The default is clamped to
    // the month it lands in, because an unclamped 31st would roll a February string
    // forward and the rollover check below would then refuse a well-formed string.
    const monthLength = new Date(year, month + 1, 0).getDate();
    const day = parts.day ?? Math.min(this.getDate(now), monthLength);

    if (this.zonal) {
      const wall = new Date(wrUtcTime(year, month, day, hours, minutes, seconds));
      if (wall.getUTCMonth() !== month || wall.getUTCDate() !== day) return null;
      return this.instant(wall);
    }

    const out = new Date(year, month, day, hours, minutes, seconds);
    // Same trap `createDate` documents: a year under 100 maps onto 1900 + year unless it
    // is written back explicitly, so `0025-08-11` used to parse as 1925.
    if (year >= 0 && year < 100) out.setFullYear(year);
    if (!this.isValid(out)) return null;
    if (out.getMonth() !== month || out.getDate() !== day) return null;
    return out;
  }
}

export { wrIsNamedFormat };
