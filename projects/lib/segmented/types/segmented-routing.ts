/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrSegmentedOption } from './segmented-option';

/** The part of an option a routing adapter reads beside its `url`. */
export type WrSegmentedLink = Pick<WrSegmentedOption, 'queryParams' | 'queryParamsHandling' | 'fragment'>;

/**
 * What the strip needs from a router: an href to render, whether a link is the
 * current page, and how to navigate on click. `WrSegmentedRouting` from
 * `ngwr/segmented/router` implements it.
 */
export interface WrSegmentedRoutingAdapter {
  /** The href for the commands and the option's query and fragment, as the browser should see it. */
  href(commands: readonly (string | number)[], link?: WrSegmentedLink): string;
  /** Whether the commands and the option's query lead to the current page. Reactive when read in a computed. */
  isActive(commands: readonly (string | number)[], exact: boolean, link?: WrSegmentedLink): boolean;
  /** Navigates on a plain click and leaves a modified one to the browser. */
  navigate(commands: readonly (string | number)[], event: MouseEvent, link?: WrSegmentedLink): void;
}
