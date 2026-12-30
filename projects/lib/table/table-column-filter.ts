/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directive, TemplateRef, inject, input } from '@angular/core';

import type { WrTableColumnFilterContext } from './types';

/**
 * A filter of your own for one column: a period of dates, an amount from and
 * to, a text. The column header gets the same funnel button as `filterItems`
 * and the template is drawn in its panel. It takes the place of `filterItems`
 * when the column has both.
 *
 * The table keeps the value and filters nothing by it: narrow `items` from
 * `(filterChange)`, or ask the server. The value travels in `filterValues` of
 * `state`, so plain data survives `JSON.stringify`; a `Date` comes back as a
 * string. `apply(null)`, an empty string and an empty array clear the filter.
 *
 * @example
 * ```html
 * <wr-table [columns]="columns" [items]="rows()" (filterChange)="onFilter($event)">
 *   <ng-template wrTableColumnFilter="name" let-value let-apply="apply">
 *     <input wrInput aria-label="Name contains" [value]="value ?? ''" (input)="apply($event.target.value)" />
 *   </ng-template>
 * </wr-table>
 * ```
 */
@Directive({
  selector: 'ng-template[wrTableColumnFilter]',
})
export class WrTableColumnFilter {
  /** Column key the filter belongs to. */
  readonly columnKey = input.required<string>({ alias: 'wrTableColumnFilter' });

  readonly template = inject<TemplateRef<WrTableColumnFilterContext>>(TemplateRef);
}
