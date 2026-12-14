/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrIconName } from 'ngwr/icon';

/** One destination: a tab on the bar, or a row of the More sheet. */
export interface WrBottomNavItem {
  /** One line, cut with an ellipsis on the bar. The accessible name. */
  readonly title: string;
  /** Icon above the title on the bar, before it in the sheet. */
  readonly icon?: WrIconName;
  /** Number over the icon, drawn by `wr-badge`: `0` draws nothing, past 99 reads `99+`. */
  readonly count?: number;
  /**
   * What a screen reader hears for `count` (`'12 new orders'`). ngwr has no
   * plural rules, so the app words it. @default the count itself
   */
  readonly countLabel?: string;
  /**
   * Router commands, the shape `[routerLink]` takes. Needs `WrBottomNavRouting`
   * from `ngwr/bottom-nav/router`, which also decides the current item.
   */
  readonly url?: readonly (string | number)[];
  /**
   * Query params of the `url` link, the shape `[queryParams]` takes. They are
   * part of the current-page rule: the item is current only while the URL
   * carries each of them. Tabs to one path that give the same param different
   * values are never current together; tabs with different params can be. An
   * item with none is current whatever the query.
   */
  readonly queryParams?: Readonly<Record<string, unknown>>;
  /**
   * What happens to the URL's current query on click, the shape
   * `[queryParamsHandling]` takes: `'preserve'` keeps it, `'merge'` adds
   * `queryParams` to it. Under `'preserve'` the query no longer decides the
   * current item.
   */
  readonly queryParamsHandling?: 'merge' | 'preserve' | 'replace' | '';
  /** Fragment of the `url` link, the shape `[fragment]` takes. It never decides the current item. */
  readonly fragment?: string;
  /**
   * Current on the exact path only. The default matches a path PREFIX, so an
   * item at `['/']` is current on every route. @default false
   */
  readonly exact?: boolean;
  /** A plain link, for an app with no router. Ignored when `url` is set. */
  readonly href?: string;
  /**
   * Whether this is the current page, said by the app. It wins over the router's
   * answer, and is the only source for an item with `href` or no link at all.
   */
  readonly current?: boolean;
}

/**
 * What the bar needs from a router: an href to render, whether a link is the
 * current page, and how to navigate on click. `WrBottomNavRouting` from
 * `ngwr/bottom-nav/router` implements it.
 */
export interface WrBottomNavRoutingAdapter {
  /** The href for the commands and the item's query and fragment, as the browser should see it. */
  href(commands: readonly (string | number)[], link?: WrBottomNavLink): string;
  /** Whether the commands and the item's query lead to the current page. Reactive when read in a computed. */
  isActive(commands: readonly (string | number)[], exact: boolean, link?: WrBottomNavLink): boolean;
  /** Navigates on a plain click and leaves a modified one to the browser. */
  navigate(commands: readonly (string | number)[], event: MouseEvent, link?: WrBottomNavLink): void;
}

/** The part of an item a routing adapter reads beside its `url`. */
export type WrBottomNavLink = Pick<WrBottomNavItem, 'queryParams' | 'queryParamsHandling' | 'fragment'>;
