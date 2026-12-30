/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { CdkScrollable } from '@angular/cdk/scrolling';
import { Directive } from '@angular/core';

import { wrCheckStyles } from 'ngwr/utils';

/**
 * Marks the scrollable body of the drawer. Applies the `wr-drawer__content`
 * class so the panel's flex layout can stretch it between the title and the
 * footer. It is a `CdkScrollable`, so a panel opened inside it follows its trigger.
 */
@Directive({
  selector: '[wrDrawerContent]',
  host: { class: 'wr-drawer__content' },
  hostDirectives: [CdkScrollable],
})
export class WrDrawerContent {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('drawer');
  }
}
