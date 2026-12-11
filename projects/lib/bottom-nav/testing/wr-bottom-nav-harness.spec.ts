import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrBottomNavHarness } from './wr-bottom-nav-harness';
import { WrBottomNavItemHarness } from './wr-bottom-nav-item-harness';

const ITEMS: readonly WrBottomNavItem[] = [
  { title: 'Home', href: '#home' },
  { title: 'Orders', href: '#orders', current: true, count: 3, countLabel: '3 new orders' },
  { title: 'Scan' },
];

@Component({
  imports: [WrBottomNav],
  template: `<wr-bottom-nav
    ariaLabel="Shop"
    [items]="items"
    [moreItems]="moreItems()"
    (itemClick)="clicked.push($event.title)"
  />`,
})
class Host {
  readonly items = ITEMS;
  readonly moreItems = signal<readonly WrBottomNavItem[]>([
    { title: 'Settings', href: '#settings' },
    { title: 'Messages', href: '#messages', count: 120, current: true },
  ]);
  readonly clicked: string[] = [];
}

@Component({
  imports: [WrBottomNav],
  template: `
    <wr-bottom-nav ariaLabel="Shop" [items]="items" [moreItems]="shop" />
    <wr-bottom-nav ariaLabel="Admin" [items]="items" [moreItems]="admin" />
  `,
})
class TwoBars {
  readonly items = ITEMS;
  readonly shop: readonly WrBottomNavItem[] = [{ title: 'Settings', href: '#shop-settings' }];
  readonly admin: readonly WrBottomNavItem[] = [{ title: 'Settings', href: '#admin-settings' }];
}

describe('WrBottomNavHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let nav: WrBottomNavHarness;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    nav = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrBottomNavHarness);
  });

  afterEach(() => fixture.destroy());

  it('finds the bar by its landmark name', async () => {
    const loader = TestbedHarnessEnvironment.loader(fixture);

    expect(await nav.getLabel()).toBe('Shop');
    expect(await loader.getHarnessOrNull(WrBottomNavHarness.with({ label: 'Shop' }))).not.toBeNull();
    expect(await loader.getHarnessOrNull(WrBottomNavHarness.with({ label: 'Other' }))).toBeNull();
  });

  it('lists the items on the bar without the More item', async () => {
    const items = await nav.getItems();

    expect(await Promise.all(items.map(item => item.getTitle()))).toEqual(['Home', 'Orders', 'Scan']);
  });

  it('reads an item: title, count, count label, current, href', async () => {
    const [orders] = await nav.getItems({ title: 'Orders' });
    const [scan] = await nav.getItems({ title: /^Sc/ });

    expect(await orders.getCount()).toBe('3');
    expect(await orders.getCountLabel()).toBe('3 new orders');
    expect(await orders.isCurrent()).toBe(true);
    expect(await orders.getHref()).toBe('#orders');
    expect(await scan.getCount()).toBeNull();
    expect(await scan.getCountLabel()).toBeNull();
    expect(await scan.isCurrent()).toBe(false);
    expect(await scan.getHref()).toBeNull();
  });

  it('answers the current item and filters by it', async () => {
    expect(await (await nav.getCurrentItem())!.getTitle()).toBe('Orders');
    expect((await nav.getItems({ current: false })).length).toBe(2);
  });

  it('clicks an item', async () => {
    await (await nav.getItems({ title: 'Scan' }))[0].click();

    expect(fixture.componentInstance.clicked).toEqual(['Scan']);
  });

  it('opens the More sheet and reads its rows', async () => {
    expect(await nav.hasMore()).toBe(true);
    expect(await nav.isMoreOpen()).toBe(false);
    expect(await nav.isMoreCurrent()).toBe(true);
    expect(await nav.getMoreItems()).toEqual([]);

    await nav.openMore();
    await nav.openMore();

    expect(await nav.isMoreOpen()).toBe(true);
    const rows = await nav.getMoreItems();
    expect(await Promise.all(rows.map(row => row.getTitle()))).toEqual(['Settings', 'Messages']);
    expect(await rows[1].getCount()).toBe('99+');
    expect(await rows[1].isCurrent()).toBe(true);
    expect((await nav.getMoreItems({ title: 'Settings' })).length).toBe(1);
  });

  it('closes the sheet when a row is clicked', async () => {
    await nav.openMore();
    await (await nav.getMoreItems({ title: 'Settings' }))[0].click();

    expect(await nav.isMoreOpen()).toBe(false);
    expect(fixture.componentInstance.clicked).toEqual(['Settings']);
  });

  it('says there is no More item, and refuses to open one', async () => {
    fixture.componentInstance.moreItems.set([]);

    expect(await nav.hasMore()).toBe(false);
    expect(await nav.isMoreCurrent()).toBe(false);
    await expect(nav.openMore()).rejects.toThrow(/no More item/);
  });

  it('reads the rows of its own sheet while another bar has one open, within the ancestor it is given', async () => {
    const two = TestBed.createComponent(TwoBars);
    two.detectChanges();
    const loader = TestbedHarnessEnvironment.loader(two);
    const shop = await loader.getHarness(WrBottomNavHarness.with({ label: 'Shop' }));
    const admin = await loader.getHarness(WrBottomNavHarness.with({ label: 'Admin' }));
    await shop.openMore();
    await admin.openMore();

    const rows = await admin.getMoreItems({ title: 'Settings' });
    expect(await Promise.all(rows.map(row => row.getHref()))).toEqual(['#admin-settings']);
    expect(await shop.getMoreItems({ ancestor: '.missing' })).toEqual([]);
    expect(await shop.getMoreItems({ ancestor: '.wr-bottom-nav__sheet-list' })).toHaveLength(1);
    two.destroy();
  });

  it('matches a row of the sheet through the item harness from the document root', async () => {
    await nav.openMore();
    const root = TestbedHarnessEnvironment.documentRootLoader(fixture);

    expect(
      await root.getHarnessOrNull(WrBottomNavItemHarness.with({ title: 'Messages', current: true }))
    ).not.toBeNull();
  });
});
