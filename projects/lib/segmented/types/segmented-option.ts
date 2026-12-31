/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrIconName } from 'ngwr/icon';

/**
 * One entry in a `<wr-segmented>` track.
 *
 * `value` is what the model receives when this segment is picked.
 * `label` is shown when present; otherwise an icon-only segment renders.
 */
export interface WrSegmentedOption<T = unknown> {
  readonly value: T;
  readonly label?: string;
  readonly icon?: WrIconName;

  /**
   * Accessible name of the option, read instead of its `label`: a short label
   * ("1") can carry a longer name ("Floor 1"). Keep the label's text in it, so
   * voice control still finds the button by what it shows. An icon-only option
   * needs one: without it the option's `value` is used as a last resort.
   */
  readonly ariaLabel?: string;
  readonly disabled?: boolean;

  /**
   * Router commands, the shape `[routerLink]` takes, which make the option a
   * link: it has an `href`, opens in a new tab, and is selected while its route
   * is the current one, so `value` does not apply to it. Needs
   * `WrSegmentedRouting` from `ngwr/segmented/router`.
   */
  readonly url?: readonly (string | number)[];
  /** Query params of the `url` link. The option is selected only while the address carries each of them. */
  readonly queryParams?: Readonly<Record<string, unknown>>;
  /** What happens to the current query on click, the shape `[queryParamsHandling]` takes. */
  readonly queryParamsHandling?: 'merge' | 'preserve' | 'replace' | '';
  /** Fragment of the `url` link. It never decides the selected option. */
  readonly fragment?: string;
  /**
   * Selected on the exact path only. The default matches a path prefix.
   *
   * @default false
   */
  readonly exact?: boolean;
}
