/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { IsActiveMatchOptions, Params, QueryParamsHandling } from '@angular/router';

import type { WrIconName } from 'ngwr/icon';

/**
 * What `[routerLinkActiveOptions]` accepts: the short form, or any subset of the
 * router's own match options (`paths`, `queryParams`, `matrixParams`, `fragment`).
 */
export type WrSidebarActiveOptions = { readonly exact: boolean } | Partial<IsActiveMatchOptions>;

/**
 * The tone of a word badge: `neutral` for Optional and Soon, `primary` for New,
 * `danger` for Deprecated. The word carries the meaning; the tone only repeats it.
 */
export type WrSidebarBadgeTone = 'neutral' | 'primary' | 'danger';

/**
 * How the current page is painted: `primary` is the brand tint, `neutral` a grey
 * one, for a shell that keeps its primary for the page's own actions.
 */
export type WrSidebarActiveTone = 'primary' | 'neutral';

/** A word on the line under the title (`New`, `Optional`, `Deprecated`). */
export interface WrSidebarBadge {
  readonly text: string;
  /** @default 'neutral' */
  readonly tone?: WrSidebarBadgeTone;
}

/** What every row can show, page or group. */
export interface WrSidebarRow {
  /** One line, cut with an ellipsis. The full text is the accessible name, and a tooltip when cut. */
  readonly title: string;
  /** One line under the title, cut with an ellipsis. Announced as the row's description. */
  readonly subtitle?: string;
  /** 16px icon before the title. Rows without one indent their children under the title's first letter. */
  readonly icon?: WrIconName;
  /** Word badge under the title. Part of the accessible name, after the title. */
  readonly badge?: WrSidebarBadge;
  /** Number at the end of the first line (`12`, `'99+'`). Part of the accessible name. */
  readonly count?: number | string;
  /**
   * What a screen reader hears for `count` (`'12 pages'`). ngwr has no plural
   * rules, so the app words it. @default the count itself
   */
  readonly countLabel?: string;
  /**
   * Something on this row is unread. A closed group holding such a row, or one
   * marked itself, shows a dot and says so (`sidebar.containsUnread`). The row
   * itself draws nothing for it: give it a `count` or a `badge`. @default false
   */
  readonly unread?: boolean;
}

/** A page: one link. */
export interface WrSidebarItem extends WrSidebarRow {
  /** Router commands array, passed to `[routerLink]`. Empty renders plain text. */
  readonly url: readonly (string | number)[];
  /** Query params of the link, passed to `[queryParams]`. */
  readonly queryParams?: Params;
  /**
   * What happens to the URL's current query on click, passed to
   * `[queryParamsHandling]`: `'preserve'` keeps it, `'merge'` adds `queryParams`
   * to it. Neither changes the current-page state, which ignores the query unless
   * `activeOptions` asks for it.
   */
  readonly queryParamsHandling?: QueryParamsHandling;
  /** Fragment of the link, passed to `[fragment]`. */
  readonly fragment?: string;
  /** Render as plain text, out of the tab order. A `badge` can say why (`Soon`). */
  readonly disabled?: boolean;
  /**
   * How the router decides this entry is the current page, in the shape of
   * `[routerLinkActiveOptions]`. The default matches a path PREFIX and ignores the query and the fragment, so an entry
   * at `['/']` is current on every route; `{ exact: true }` is what a "Home"
   * entry wants. It decides the current row only: `autoExpand` finds the groups
   * holding the current route by the same prefix rule either way.
   *
   * @default { exact: false }
   */
  readonly activeOptions?: WrSidebarActiveOptions;
}

/** A group of entries that opens and closes. Groups nest, three levels deep at most. */
export interface WrSidebarGroup extends WrSidebarRow {
  readonly children: readonly WrSidebarEntry[];
  /**
   * Makes the group a page as well: the title links here and the arrow becomes a
   * button of its own. The group's link is current on an EXACT path match only,
   * since its children own the paths below it.
   */
  readonly url?: readonly (string | number)[];
  /** Query params of the group's own link, passed to `[queryParams]`. */
  readonly queryParams?: Params;
  /**
   * What happens to the URL's current query on click, passed to
   * `[queryParamsHandling]`: `'preserve'` keeps it, `'merge'` adds `queryParams`
   * to it. Neither changes the current-page state: a group's link ignores the
   * query.
   */
  readonly queryParamsHandling?: QueryParamsHandling;
  /** Fragment of the group's own link, passed to `[fragment]`. */
  readonly fragment?: string;
  /** Open on first render. @default false */
  readonly defaultOpen?: boolean;
}

/** A group the person has just opened or closed: what `(groupToggle)` emits. */
export interface WrSidebarGroupToggle {
  /** The entry, as it was bound in `entries`. */
  readonly group: WrSidebarGroup;
  /** The titles from level 1 down to the group, which tell two groups of one name apart. */
  readonly path: readonly string[];
  /** Whether the group is open now. */
  readonly open: boolean;
}

/**
 * A row that does something instead of going somewhere (open the search, start a
 * new record): a `<button>` with the look and the keyboard of a link row. It has
 * no route, so it is never the current page and no group opens for it.
 */
export interface WrSidebarAction extends WrSidebarRow {
  /** Called on click, and on Enter and Space as on any button. */
  readonly action: () => void;
  /**
   * The chord that runs the same action, in the `ngwr/hotkey` form (`'mod+k'`).
   * Drawn at the end of the row the way the platform writes it and published as
   * `aria-keyshortcuts`. A hint only: the app binds the chord itself.
   */
  readonly shortcut?: string;
  /** Render as plain text, out of the tab order. A `badge` can say why (`Soon`). */
  readonly disabled?: boolean;
}

/** A page, a group or an action. */
export type WrSidebarEntry = WrSidebarItem | WrSidebarGroup | WrSidebarAction;
