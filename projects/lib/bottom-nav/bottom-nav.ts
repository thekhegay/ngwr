/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  Directive,
  ViewEncapsulation,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  output,
} from '@angular/core';

import { WrBadge } from 'ngwr/badge';
import { WrDrawer, WrDrawerContent, WrDrawerTitle } from 'ngwr/drawer';
import { useI18nText, wrReadI18nText } from 'ngwr/i18n';
import { WrIcon } from 'ngwr/icon';
import { wrCheckStyles, wrRandomId } from 'ngwr/utils';

import { WR_BOTTOM_NAV_ROUTING } from './tokens';
import type { WrBottomNavItem } from './types';

/** One rendered destination, with everything the template needs already decided. */
interface BottomNavNode {
  readonly item: WrBottomNavItem;
  readonly title: string;
  readonly icon: string | null;
  /** `null` draws no badge. `0` is `null` too: the badge hides it, so nothing is read either. */
  readonly count: number | null;
  /** What a screen reader hears after the title, or `null`. */
  readonly countText: string | null;
  /** The `href` to render. `null` makes the item a `<button>`. */
  readonly href: string | null;
  readonly current: boolean;
}

/**
 * Marks content for the More sheet of a `<wr-bottom-nav>`, drawn under its
 * `moreItems`: the signed-in person, a language switch, Sign out. Its presence
 * alone shows the More item, so a sheet can hold nothing but this.
 *
 * @example
 * ```html
 * <wr-bottom-nav [items]="tabs" [(moreOpen)]="moreOpen">
 *   <div wrBottomNavMore>
 *     <button wr-btn block outlined (click)="signOut()">Sign out</button>
 *   </div>
 * </wr-bottom-nav>
 * ```
 */
@Directive({
  selector: '[wrBottomNavMore]',
  host: { class: 'wr-bottom-nav__more-content' },
})
export class WrBottomNavMore {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('bottom-nav');
  }
}

/**
 * The bottom bar of a phone: a few destinations with an icon, a title and an
 * optional count, the current one marked `aria-current="page"`, and a More item
 * that opens a bottom sheet with the rest.
 *
 * Every item is a link or a button of its own, in the tab order: Tab reaches
 * each one, Enter activates it, and Space too on a button. An item with a `url`
 * is a router link and needs `WrBottomNavRouting` from `ngwr/bottom-nav/router`,
 * which also decides the current item; one with an `href` is a plain link; one
 * with neither is a button. Each of them emits `itemClick`.
 *
 * The More item appears when `moreItems` has entries or `[wrBottomNavMore]`
 * content is projected. It opens a `<wr-drawer>` from the bottom edge, which
 * closes when one of its items is chosen. While the current page is one of
 * `moreItems`, or `moreCurrent` is set, the More item is painted as current and
 * says so (`bottomNav.containsCurrent`).
 *
 * The bar sits in the flow, at the end of a column shell. `fixed` pins it to
 * the bottom of the viewport instead; the page then needs its own bottom
 * padding of `--wr-bottom-nav-height` plus the safe area. Either way the bar
 * pads itself by `env(safe-area-inset-bottom)`, which needs
 * `viewport-fit=cover` in the page's viewport meta. Items are 56px tall and
 * sheet rows 44px, under any pointer.
 *
 * @example
 * ```html
 * <wr-bottom-nav
 *   wrBottomNavRouting
 *   [items]="[
 *     { title: 'Home', icon: 'home', url: ['/'], exact: true },
 *     { title: 'Orders', icon: 'cart', url: ['/orders'], count: 3, countLabel: '3 new orders' }
 *   ]"
 *   [moreItems]="[{ title: 'Settings', icon: 'cog', url: ['/settings'] }]"
 * />
 * ```
 *
 * @see https://ngwr.dev/reference/components/bottom-nav
 */
@Component({
  selector: 'wr-bottom-nav',
  templateUrl: './bottom-nav.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-bottom-nav',
    role: 'navigation',
    '[attr.aria-label]': 'resolvedAriaLabel()',
    '[class.wr-bottom-nav--fixed]': 'fixed()',
  },
  imports: [NgTemplateOutlet, WrBadge, WrDrawer, WrDrawerContent, WrDrawerTitle, WrIcon],
})
export class WrBottomNav {
  /** The destinations on the bar, in order. Three to five fit a phone, the More item included. */
  readonly items = input<readonly WrBottomNavItem[]>([]);

  /** The destinations behind the More item, as rows of its sheet. @default [] */
  readonly moreItems = input<readonly WrBottomNavItem[]>([]);

  /** Whether the More sheet is open. Two-way bindable. @default false */
  readonly moreOpen = model(false);

  /**
   * Paint the More item as holding the current page, for a page that is linked
   * from projected `[wrBottomNavMore]` content. A current entry of `moreItems`
   * does it without this. @default false
   */
  readonly moreCurrent = input(false, { transform: coerceBooleanProperty });

  /** Pin the bar to the bottom of the viewport. @default false */
  readonly fixed = input(false, { transform: coerceBooleanProperty });

  /** Accessible name of the navigation landmark. Falls back to `bottomNav.label`, then `'Main navigation'`. */
  readonly ariaLabel = input<string | null>(null);

  /** Text of the More item and title of its sheet. Falls back to `bottomNav.more`, then `'More'`. */
  readonly moreLabel = input<string | null>(null);

  /** Emits the item a tap, a click or the keyboard activated, on the bar or in the sheet. */
  readonly itemClick = output<WrBottomNavItem>();

  protected readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'bottomNav.label', 'Main navigation');
  protected readonly resolvedMoreLabel = useI18nText(this.moreLabel, 'bottomNav.more', 'More');

  /** Spoken after the More item while the current page is behind it. */
  protected readonly containsCurrentLabel = wrReadI18nText('bottomNav.containsCurrent', 'contains the current page');

  private readonly routing = inject(WR_BOTTOM_NAV_ROUTING, { optional: true });
  private readonly moreContent = contentChild(WrBottomNavMore);

  protected readonly bar = computed(() => this.items().map(item => this.node(item)));
  protected readonly sheet = computed(() => this.moreItems().map(item => this.node(item)));

  protected readonly hasMore = computed(() => this.moreItems().length > 0 || !!this.moreContent());

  protected readonly moreHoldsCurrent = computed(() => this.moreCurrent() || this.sheet().some(node => node.current));

  /** The sheet's id, which the More item publishes in `aria-controls` while the sheet is open. */
  protected readonly sheetId = wrRandomId('wr-bottom-nav-sheet');

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('bottom-nav');

    // Removing the last More content destroys the drawer, and a destroyed drawer
    // never writes `open` back: without this the next More content opens at once.
    let had = false;
    effect(() => {
      const has = this.hasMore();
      if (had && !has) this.moreOpen.set(false);
      had = has;
    });
  }

  protected activate(node: BottomNavNode, event: MouseEvent, fromSheet: boolean): void {
    const url = node.item.url;
    if (url && this.routing) this.routing.navigate(url, event, node.item);
    if (fromSheet) this.moreOpen.set(false);
    this.itemClick.emit(node.item);
  }

  /** Types the template's outlet context, which `ng-template` leaves as `any`. */
  protected asNode(value: unknown): BottomNavNode {
    return value as BottomNavNode;
  }

  private node(item: WrBottomNavItem): BottomNavNode {
    const url = item.url;
    if (url && !this.routing) {
      throw new Error(
        '<wr-bottom-nav>: an item sets `url`, but no routing adapter is provided. ' +
          "Add `WrBottomNavRouting` from 'ngwr/bottom-nav/router' to the `imports` of the component that " +
          'declares the bar and put `wrBottomNavRouting` on it, or link the item with `href`.'
      );
    }
    const count = item.count === undefined || item.count === 0 || Number.isNaN(item.count) ? null : item.count;
    return {
      item,
      title: item.title,
      icon: item.icon ?? null,
      count,
      countText: count === null ? null : (item.countLabel ?? String(count)),
      href: url && this.routing ? this.routing.href(url, item) : (item.href ?? null),
      current: item.current ?? (url && this.routing ? this.routing.isActive(url, item.exact ?? false, item) : false),
    };
  }
}
