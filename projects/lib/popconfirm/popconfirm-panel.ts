/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, ViewEncapsulation, input, output } from '@angular/core';

import { WrButton } from 'ngwr/button';
import type { WrColor } from 'ngwr/theme';
import { wrCheckStyles } from 'ngwr/utils';

/**
 * Confirmation panel rendered inside the popconfirm overlay. Not part
 * of the public template API — use `[wrPopconfirm]` instead.
 *
 * @internal
 */
@Component({
  selector: 'wr-popconfirm',
  templateUrl: './popconfirm-panel.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-popconfirm' },
  imports: [WrButton],
})
export class WrPopconfirmPanel {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('popconfirm');
  }

  readonly message = input.required<string>();

  /** Id the anchoring directive points `aria-describedby` at. */
  readonly messageId = input<string | null>(null);
  readonly confirmText = input<string>('Confirm');
  readonly cancelText = input<string>('Cancel');
  readonly confirmColor = input<WrColor>('primary');

  /** Whether the confirmed action is running: Confirm loads and Cancel is off. */
  readonly pending = input(false);

  /** Why the confirmed action failed, in the app's words: shown under the question. */
  readonly error = input<string | null>(null);

  /** Id the anchoring directive adds to `aria-describedby` while `error` shows. */
  readonly errorId = input<string | null>(null);

  readonly confirmed = output<void>();
  readonly cancelled = output<void>();
}
