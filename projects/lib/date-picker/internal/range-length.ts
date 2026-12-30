/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrDateAdapter } from 'ngwr/date';

/** A range longer than `max` or shorter than `min` days, `null` where there is no limit. */
export interface WrRangeLimits {
  readonly min: number | null;
  readonly max: number | null;
}

/** Calendar days from `a` to `b` in either order, counting both: one day is 1. */
export function rangeDays(adapter: WrDateAdapter<Date>, a: Date, b: Date): number {
  const serial = (date: Date): number =>
    new Date(0).setUTCFullYear(adapter.getYear(date), adapter.getMonth(date), adapter.getDate(date)) / 86_400_000;
  return Math.abs(Math.round(serial(b) - serial(a))) + 1;
}

/** Whether a range of `days` days is one the limits allow. */
export function rangeAllowed(days: number, { min, max }: WrRangeLimits): boolean {
  return (min === null || days >= min) && (max === null || days <= max);
}
