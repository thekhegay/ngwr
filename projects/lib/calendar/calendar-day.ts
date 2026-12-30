/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, TemplateRef, inject } from '@angular/core';

import type { WrCalendarDayContext } from './types';

/**
 * Content under the number of every day cell: a price, free places, a dot.
 * Goes inside `<wr-calendar>`, `<wr-date-picker>` or
 * `<wr-date-range-picker>`.
 *
 * What it renders joins the cell's accessible name after the date, so give a
 * mark with no text a visually hidden one. The cell is a button: put no
 * control in it.
 *
 * @example
 * ```html
 * <wr-calendar [(date)]="picked">
 *   <ng-template wrCalendarDay let-date let-disabled="disabled">
 *     @if (!disabled) { {{ priceOf(date) }} }
 *   </ng-template>
 * </wr-calendar>
 * ```
 *
 * @see https://ngwr.dev/reference/components/calendar
 */
@Directive({ selector: 'ng-template[wrCalendarDay]' })
export class WrCalendarDay {
  /** @internal */
  readonly template = inject<TemplateRef<WrCalendarDayContext>>(TemplateRef);

  /* eslint-disable @typescript-eslint/no-unused-vars -- a guard's parameters exist to be narrowed, never read */
  static ngTemplateContextGuard(_: WrCalendarDay, context: unknown): context is WrCalendarDayContext {
    return true;
  }
  /* eslint-enable @typescript-eslint/no-unused-vars */
}
