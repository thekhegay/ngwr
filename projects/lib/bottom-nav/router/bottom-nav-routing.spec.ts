/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter, withHashLocation } from '@angular/router';

import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { afterEach, describe, expect, it } from 'vitest';

import { WrBottomNavRouting } from './bottom-nav-routing';

@Component({ template: 'Routed page' })
class Page {}

const ITEMS: readonly WrBottomNavItem[] = [
  { title: 'Home', url: ['/'], exact: true },
  { title: 'Orders', url: ['/orders'], count: 2 },
  { title: 'Profile', url: ['/profile'] },
];

const MORE: readonly WrBottomNavItem[] = [{ title: 'Settings', url: ['/settings'] }];

@Component({
  imports: [RouterOutlet, WrBottomNav, WrBottomNavRouting],
  template: `
    <router-outlet />
    <wr-bottom-nav wrBottomNavRouting [items]="items()" [moreItems]="moreItems" [(moreOpen)]="moreOpen" />
  `,
})
class Shell {
  readonly items = signal(ITEMS);
  readonly moreItems = MORE;
  readonly moreOpen = signal(false);
}

/** A bar declared under `/admin`, whose items use RELATIVE commands. */
@Component({
  imports: [WrBottomNav, WrBottomNavRouting],
  template: `<wr-bottom-nav wrBottomNavRouting [items]="items" />`,
})
class RelativeShell {
  readonly items: readonly WrBottomNavItem[] = [
    { title: 'Users', url: ['users'] },
    { title: 'Roles', url: ['roles'] },
  ];
}

@Component({ imports: [RouterOutlet], template: '<router-outlet />' })
class Root {}

const ROUTES = [
  { path: '', component: Page },
  { path: 'orders', component: Page },
  { path: 'orders/:id', component: Page },
  { path: 'profile', component: Page },
  { path: 'settings', component: Page },
];

describe('WrBottomNavRouting', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Shell>>;
  let router: Router;

  const items = (): HTMLAnchorElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>(
      '.wr-bottom-nav__item:not(.wr-bottom-nav__item--more)'
    ),
  ];
  const item = (title: string): HTMLAnchorElement =>
    items().find(el => el.querySelector('.wr-bottom-nav__label')!.textContent.trim() === title)!;
  const more = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.wr-bottom-nav__item--more')!;
  const row = (title: string): HTMLAnchorElement =>
    [...document.querySelectorAll<HTMLAnchorElement>('.wr-bottom-nav__row')].find(
      el => el.querySelector('.wr-bottom-nav__row-title')!.textContent.trim() === title
    )!;
  const current = (): string[] =>
    items()
      .filter(el => el.getAttribute('aria-current') === 'page')
      .map(el => el.querySelector('.wr-bottom-nav__label')!.textContent.trim());

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const create = async (url: string, features: Parameters<typeof provideRouter>[1][] = []): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter(ROUTES, ...features)] });
    router = TestBed.inject(Router);
    await router.navigateByUrl(url);
    fixture = TestBed.createComponent(Shell);
    await settle();
  };

  afterEach(() => fixture.destroy());

  it('renders each item with url as a link to the route', async () => {
    await create('/');

    expect(items().map(el => el.tagName)).toEqual(['A', 'A', 'A']);
    expect(items().map(el => el.getAttribute('href'))).toEqual(['/', '/orders', '/profile']);
  });

  it('marks the item of the current route and moves the mark on navigation', async () => {
    await create('/orders');

    expect(current()).toEqual(['Orders']);

    await router.navigateByUrl('/profile');
    await settle();

    expect(current()).toEqual(['Profile']);
  });

  it('matches a path prefix by default and the whole path with exact', async () => {
    await create('/orders/42');

    // `Home` at `/` is a prefix of every URL: `exact` is what keeps it off here.
    expect(current()).toEqual(['Orders']);

    fixture.componentInstance.items.set([{ title: 'Home', url: ['/'] }, ...ITEMS.slice(1)]);
    await settle();

    expect(current()).toEqual(['Home', 'Orders']);
  });

  it('lets an item say it is current itself, over the router', async () => {
    await create('/orders');

    fixture.componentInstance.items.set([
      { title: 'Home', url: ['/'], current: true },
      { title: 'Orders', url: ['/orders'], current: false },
    ]);
    await settle();

    expect(current()).toEqual(['Home']);
  });

  it('navigates on a plain click, without leaving the page', async () => {
    await create('/');

    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 });
    item('Orders').dispatchEvent(event);
    await settle();

    expect(event.defaultPrevented).toBe(true);
    expect(router.url).toBe('/orders');
    expect(current()).toEqual(['Orders']);
  });

  it('leaves a modified click to the browser', async () => {
    await create('/');

    const event = new MouseEvent('click', { bubbles: true, cancelable: true, button: 0, metaKey: true });
    // Added after the bar's own listener, so it runs after it: it reads whether the adapter claimed the
    // click, then claims it, since jsdom would try to follow the link.
    const claimed: boolean[] = [];
    item('Orders').addEventListener(
      'click',
      e => {
        claimed.push(e.defaultPrevented);
        e.preventDefault();
      },
      { once: true }
    );
    item('Orders').dispatchEvent(event);
    await settle();

    expect(claimed).toEqual([false]);
    expect(router.url).toBe('/');
  });

  it('paints More while the current route is one of its rows, and navigates from the sheet', async () => {
    await create('/settings');

    expect(current()).toEqual([]);
    expect(more().classList).toContain('wr-bottom-nav__item--current');

    await router.navigateByUrl('/');
    await settle();
    expect(more().classList).not.toContain('wr-bottom-nav__item--current');

    more().click();
    await settle();
    expect(row('Settings').getAttribute('href')).toBe('/settings');

    row('Settings').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
    await settle();

    expect(router.url).toBe('/settings');
    expect(fixture.componentInstance.moreOpen()).toBe(false);
  });

  it('writes the href the location strategy serves', async () => {
    await create('/', [withHashLocation()]);

    expect(item('Orders').getAttribute('href')).toBe('#/orders');
  });

  describe('query params and fragment', () => {
    const FILTERS: readonly WrBottomNavItem[] = [
      { title: 'Open', url: ['/orders'], queryParams: { status: 'open' } },
      { title: 'Closed', url: ['/orders'], queryParams: { status: 'closed' }, fragment: 'list' },
      { title: 'Profile', url: ['/profile'] },
    ];

    const withItems = async (url: string, list: readonly WrBottomNavItem[]): Promise<void> => {
      await create(url);
      fixture.componentInstance.items.set(list);
      await settle();
    };

    it('writes the query and the fragment into the href', async () => {
      await withItems('/', FILTERS);

      expect(items().map(el => el.getAttribute('href'))).toEqual([
        '/orders?status=open',
        '/orders?status=closed#list',
        '/profile',
      ]);
    });

    it('marks only the item whose query params the URL carries', async () => {
      await withItems('/orders?status=open', FILTERS);
      expect(current()).toEqual(['Open']);

      await router.navigateByUrl('/orders?status=closed&page=2');
      await settle();
      expect(current()).toEqual(['Closed']);

      await router.navigateByUrl('/orders');
      await settle();
      expect(current()).toEqual([]);
    });

    it('keeps an item with no query params current whatever the query', async () => {
      await withItems('/orders?status=open', [{ title: 'Orders', url: ['/orders'] }, ...FILTERS]);

      expect(current()).toEqual(['Orders', 'Open']);
    });

    it('navigates with the query and the fragment on a click', async () => {
      await withItems('/', FILTERS);

      item('Closed').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
      await settle();

      expect(router.url).toBe('/orders?status=closed#list');
      expect(current()).toEqual(['Closed']);
    });

    it('keeps or merges the current query as the handling says', async () => {
      await withItems('/orders?page=2', [
        { title: 'Kept', url: ['/profile'], queryParamsHandling: 'preserve' },
        { title: 'Merged', url: ['/orders'], queryParams: { status: 'open' }, queryParamsHandling: 'merge' },
      ]);

      expect(items().map(el => el.getAttribute('href'))).toEqual(['/profile?page=2', '/orders?page=2&status=open']);
      expect(current()).toEqual([]);

      item('Merged').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, button: 0 }));
      await settle();

      expect(router.url).toBe('/orders?page=2&status=open');
      expect(current()).toEqual(['Merged']);
    });
  });

  it('resolves relative commands against the route that declares the bar', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          {
            path: 'admin',
            component: RelativeShell,
            children: [
              { path: 'users', component: Page },
              { path: 'roles', component: Page },
            ],
          },
        ]),
      ],
    });
    router = TestBed.inject(Router);
    const root = TestBed.createComponent(Root);
    fixture = root as never;
    await router.navigateByUrl('/admin/roles');
    await settle();

    expect(items().map(el => el.getAttribute('href'))).toEqual(['/admin/users', '/admin/roles']);
    expect(current()).toEqual(['Roles']);
  });
});
