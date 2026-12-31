/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrDateAdapter } from 'ngwr/date';
import { wrClamp } from 'ngwr/utils';

const PATTERN = /^([01]?\d|2[0-3]):([0-5]\d)$/;

/** Time-of-day bounds in minutes from midnight, `null` where there is none. */
export interface WrTimeBounds {
  readonly min: number | null;
  readonly max: number | null;
}

/** `'HH:mm'` as minutes from midnight; anything else is no bound. */
export function parseTimeBound(value: string | null | undefined): number | null {
  const match = value ? PATTERN.exec(value) : null;
  return match ? Number(match[1]) * 60 + Number(match[2]) : null;
}

/** Whether a minute of the day is inside the bounds. */
export function timeAllowed(time: number, { min, max }: WrTimeBounds): boolean {
  return (min === null || time >= min) && (max === null || time <= max);
}

/** The minute nearest to `time` that is inside both the bounds and `from` to `to`, or `null`. */
export function timeWithin(time: number, { min, max }: WrTimeBounds, from = 0, to = 1439): number | null {
  const low = Math.max(from, min ?? from);
  const high = Math.min(to, max ?? to);
  return low > high ? null : wrClamp(time, low, high);
}

/** `date` with its clock moved inside the bounds: the same object when it is there already. */
export function dateWithin(adapter: WrDateAdapter<Date>, date: Date, bounds: WrTimeBounds): Date {
  const time = adapter.getHours(date) * 60 + adapter.getMinutes(date);
  const next = timeWithin(time, bounds);
  return next === null || next === time ? date : adapter.setTime(date, Math.floor(next / 60), next % 60, 0);
}
