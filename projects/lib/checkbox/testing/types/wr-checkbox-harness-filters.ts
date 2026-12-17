/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { BaseHarnessFilters } from '@angular/cdk/testing';

/** Narrows which `<wr-checkbox>` a harness query matches. */
export interface WrCheckboxHarnessFilters extends BaseHarnessFilters {
  /** Match the projected label — a string is an exact match, a RegExp is tested. */
  readonly label?: string | RegExp;
  /**
   * Match the box's `checkboxValue`, its identity in a group. Only a primitive
   * identity reaches the DOM, so nothing matches an object or an array, see
   * `WrCheckboxHarness.getCheckboxValue`.
   */
  readonly checkboxValue?: string | RegExp;
  /** Match only ticked (`true`) or only unticked (`false`) boxes. */
  readonly checked?: boolean;
  /** Match only enabled (`false`) or only disabled (`true`) boxes. */
  readonly disabled?: boolean;
}

/** Narrows which `<wr-checkbox-group>` a harness query matches. */
export interface WrCheckboxGroupHarnessFilters extends BaseHarnessFilters {
  /** Match only groups that refuse every box (`true`) or offer at least one (`false`). */
  readonly disabled?: boolean;
}
