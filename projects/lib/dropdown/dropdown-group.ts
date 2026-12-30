/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, ViewEncapsulation, input } from '@angular/core';

import { wrCheckStyles, wrRandomId } from 'ngwr/utils';

/**
 * A headed section of a `<wr-dropdown-menu>`: a `role="group"` named by its
 * label. The label is not an item: the arrows and the type-ahead walk the items
 * inside and skip it. A group with no items is hidden.
 *
 * @example
 * ```html
 * <wr-dropdown-menu #menu>
 *   <wr-dropdown-group label="This file">
 *     <wr-dropdown-item (click)="rename()">Rename</wr-dropdown-item>
 *     <wr-dropdown-item (click)="move()">Move</wr-dropdown-item>
 *   </wr-dropdown-group>
 *   <wr-dropdown-group label="Sharing">
 *     <wr-dropdown-item (click)="copyLink()">Copy link</wr-dropdown-item>
 *   </wr-dropdown-group>
 * </wr-dropdown-menu>
 * ```
 *
 * @see https://ngwr.dev/reference/components/dropdown
 */
@Component({
  selector: 'wr-dropdown-group',
  template: '<div class="wr-dropdown-group__label" [id]="labelId">{{ label() }}</div><ng-content />',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-dropdown-group', role: 'group', '[attr.aria-labelledby]': 'labelId' },
})
export class WrDropdownGroup {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('dropdown');
  }

  /** Section heading shown above the items, and the group's accessible name. */
  readonly label = input.required<string>();

  protected readonly labelId = wrRandomId('wr-dropdown-group-label');
}
