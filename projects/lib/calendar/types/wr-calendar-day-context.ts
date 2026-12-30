/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

/** What `ng-template[wrCalendarDay]` is given for one day cell. */
export interface WrCalendarDayContext {
  /** The day, at local midnight. */
  readonly $implicit: Date;
  readonly date: Date;
  /** Whether the day is picked. The days between the ends of a range are not. */
  readonly selected: boolean;
  /** Whether the day cannot be picked. */
  readonly disabled: boolean;
  readonly today: boolean;
}
