/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, ViewEncapsulation } from '@angular/core';

import { wrCheckStyles } from 'ngwr/utils';

/**
 * Thin horizontal separator inside a `<wr-dropdown-menu>`, between groups of
 * items. Not an item: the arrows and the type-ahead skip it.
 *
 * @example
 * ```html
 * <wr-dropdown-menu #menu>
 *   <wr-dropdown-item (click)="copy()">Copy</wr-dropdown-item>
 *   <wr-dropdown-item (click)="rename()">Rename</wr-dropdown-item>
 *   <wr-dropdown-divider />
 *   <wr-dropdown-item (click)="remove()">Delete</wr-dropdown-item>
 * </wr-dropdown-menu>
 * ```
 *
 * @see https://ngwr.dev/reference/components/dropdown
 */
@Component({
  selector: 'wr-dropdown-divider',
  template: '',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-dropdown-divider',
    role: 'separator',
    'aria-orientation': 'horizontal',
  },
})
export class WrDropdownDivider {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('dropdown');
  }
}
