import { Component, computed, signal } from '@angular/core';

import { Home, Package, Settings, ShoppingCart, Users } from 'lucide';
import { WrBottomNav, WrBottomNavMore, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { WrButton } from 'ngwr/button';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

import BottomNavPreview from './bottom-nav.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  type DocCodeFile,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-bottom-nav-page',
  templateUrl: './bottom-nav.html',
  imports: [
    BottomNavPreview,
    DocOverviewComponent,
    WrBottomNav,
    WrBottomNavMore,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
  providers: [
    provideWrIcons(wrLucideIcons({ home: Home, cart: ShoppingCart, box: Package, users: Users, cog: Settings })),
  ],
})
export default class BottomNavPage {
  protected readonly current = signal('Home');

  protected readonly items = computed<readonly WrBottomNavItem[]>(() => [
    { title: 'Home', icon: 'home', current: this.current() === 'Home' },
    { title: 'Orders', icon: 'cart', count: 3, countLabel: '3 new orders', current: this.current() === 'Orders' },
    { title: 'Products', icon: 'box', current: this.current() === 'Products' },
  ]);

  protected readonly moreItems = computed<readonly WrBottomNavItem[]>(() => [
    { title: 'Customers', icon: 'users', count: 120, current: this.current() === 'Customers' },
    { title: 'Settings', icon: 'cog', current: this.current() === 'Settings' },
  ]);

  protected readonly moreOpen = signal(false);

  protected readonly sheetItems: readonly WrBottomNavItem[] = [
    { title: 'Home', icon: 'home', current: true },
    { title: 'Orders', icon: 'cart' },
  ];

  protected readonly sheetMoreItems: readonly WrBottomNavItem[] = [{ title: 'Settings', icon: 'cog' }];

  protected readonly snippets = {
    basic: `<wr-bottom-nav
  [items]="items()"
  [moreItems]="moreItems()"
  (itemClick)="current.set($event.title)"
/>`,
    basicTs: `import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';

protected readonly current = signal('Home');

protected readonly items = computed<readonly WrBottomNavItem[]>(() => [
  { title: 'Home', icon: 'home', current: this.current() === 'Home' },
  {
    title: 'Orders',
    icon: 'cart',
    count: 3,
    countLabel: '3 new orders', // what a screen reader hears
    current: this.current() === 'Orders',
  },
  { title: 'Products', icon: 'box', current: this.current() === 'Products' },
]);

protected readonly moreItems = computed<readonly WrBottomNavItem[]>(() => [
  { title: 'Customers', icon: 'users', count: 120, current: this.current() === 'Customers' },
  { title: 'Settings', icon: 'cog', current: this.current() === 'Settings' },
]);`,
    router: `import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { WrBottomNavRouting } from 'ngwr/bottom-nav/router';

@Component({
  imports: [RouterOutlet, WrBottomNav, WrBottomNavRouting],
  template: \`
    <router-outlet />
    <wr-bottom-nav wrBottomNavRouting [items]="tabs" [moreItems]="rest" />
  \`,
})
export class Shell {
  protected readonly tabs: readonly WrBottomNavItem[] = [
    // Without exact, '/' matches every URL
    { title: 'Home', icon: 'home', url: ['/'], exact: true },
    { title: 'Orders', icon: 'cart', url: ['/orders'] }, // stays current on /orders/42
  ];

  protected readonly rest: readonly WrBottomNavItem[] = [
    { title: 'Settings', icon: 'cog', url: ['/settings'] },
  ];
}`,
    query: `protected readonly tabs: readonly WrBottomNavItem[] = [
  // current on /orders?status=open, and on /orders/42?status=open
  { title: 'Open', icon: 'cart', url: ['/orders'], queryParams: { status: 'open' } },
  // current on /orders?status=closed
  { title: 'Closed', icon: 'box', url: ['/orders'], queryParams: { status: 'closed' } },
  // on /orders?status=open a click goes to /customers?status=open
  { title: 'Customers', icon: 'users', url: ['/customers'], queryParamsHandling: 'preserve' },
];`,
    sheet: `<wr-bottom-nav [items]="items" [moreItems]="moreItems" [(moreOpen)]="moreOpen">
  <button wr-btn wrBottomNavMore block outlined type="button" (click)="signOut()">
    Sign out
  </button>
</wr-bottom-nav>`,
    sheetTs: `import { WrBottomNav, WrBottomNavMore } from 'ngwr/bottom-nav';

protected readonly moreOpen = signal(false);

protected signOut(): void {
  this.moreOpen.set(false);
}`,
    fixed: `<main class="page">…</main>
<wr-bottom-nav fixed wrBottomNavRouting [items]="tabs" />`,
    fixedStyles: `.page {
  // The bar's height plus the home indicator
  padding-block-end: calc(3.5rem + env(safe-area-inset-bottom, 0px));
}

// Any colour: the hooks sit on the bar, and on the sheet for its rows
.wr-bottom-nav,
.wr-bottom-nav__sheet {
  --wr-bottom-nav-current-color: var(--wr-color-success-ink);
  --wr-bottom-nav-current-bg: var(--wr-color-success-soft);
}`,
  };

  protected readonly basicFiles: readonly DocCodeFile[] = [
    { label: 'HTML', language: 'angular-html', code: this.snippets.basic },
    { label: 'TS', language: 'typescript', code: this.snippets.basicTs },
  ];

  protected readonly sheetFiles: readonly DocCodeFile[] = [
    { label: 'HTML', language: 'angular-html', code: this.snippets.sheet },
    { label: 'TS', language: 'typescript', code: this.snippets.sheetTs },
  ];

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'items',
      description: 'The destinations on the bar, in order.',
      type: 'readonly WrBottomNavItem[]',
      default: '[]',
    },
    {
      name: 'moreItems',
      description: 'The destinations behind More, as rows of its sheet.',
      type: 'readonly WrBottomNavItem[]',
      default: '[]',
    },
    {
      name: 'moreOpen',
      description: 'Whether the More sheet is open. Two-way bindable.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'moreOpenChange',
      description: 'Emits when the sheet opens or closes.',
      type: 'boolean',
    },
    {
      name: 'moreCurrent',
      description: 'Paint More as holding the current page, for a page linked from projected content.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'fixed',
      description: 'Pin the bar to the bottom of the viewport.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'ariaLabel',
      description: 'Name of the navigation landmark. Falls back to `bottomNav.label`.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'moreLabel',
      description: 'Text of the More item and title of its sheet. Falls back to `bottomNav.more`.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'itemClick',
      description: 'The item that was activated, on the bar or in the sheet.',
      type: 'WrBottomNavItem',
    },
    {
      name: '[wrBottomNavMore]',
      description: 'Content for the More sheet, under its rows. `WrBottomNavMore`.',
      type: 'slot',
    },
    {
      name: '[wrBottomNavRouting]',
      description: '`WrBottomNavRouting` from `ngwr/bottom-nav/router`: router links and the current item for `url`.',
      type: 'directive',
    },
    {
      name: 'WrBottomNavItem',
      description:
        '`{ title, icon?, count?, countLabel?, url?, queryParams?, queryParamsHandling?, fragment?, exact?, href?, current? }`: one destination.',
      type: 'interface',
    },
    {
      name: 'WrBottomNavRoutingAdapter',
      description: '`{ href(), isActive(), navigate() }`: what `WR_BOTTOM_NAV_ROUTING` provides.',
      type: 'interface',
    },
    {
      name: 'WrBottomNavLink',
      description:
        '`{ queryParams?, queryParamsHandling?, fragment? }` of an item: what an adapter reads beside `url`.',
      type: 'type',
    },
    {
      name: 'WR_BOTTOM_NAV_ROUTING',
      description: 'The token the bar reads its routing adapter from.',
      type: 'InjectionToken<WrBottomNavRoutingAdapter>',
    },
  ];
}
