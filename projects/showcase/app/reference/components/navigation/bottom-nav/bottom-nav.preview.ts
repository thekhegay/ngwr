import { Component, computed, signal } from '@angular/core';

import { Home, Package, Settings, ShoppingCart, Users } from 'lucide';
import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

@Component({
  selector: 'ngwr-bottom-nav-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrBottomNav],
  providers: [
    provideWrIcons(wrLucideIcons({ home: Home, cart: ShoppingCart, box: Package, users: Users, cog: Settings })),
  ],
  template: `<wr-bottom-nav
    class="ngwr-demo-frame ngwr-demo-frame--outlined ngwr-demo-frame--clip"
    ariaLabel="Shop"
    [items]="items()"
    [moreItems]="moreItems()"
    (itemClick)="current.set($event.title)"
  />`,
})
export default class BottomNavPreview {
  protected readonly current = signal('Orders');

  protected readonly items = computed<readonly WrBottomNavItem[]>(() => [
    { title: 'Home', icon: 'home', current: this.current() === 'Home' },
    { title: 'Orders', icon: 'cart', count: 3, countLabel: '3 new orders', current: this.current() === 'Orders' },
    { title: 'Products', icon: 'box', current: this.current() === 'Products' },
  ]);

  protected readonly moreItems = computed<readonly WrBottomNavItem[]>(() => [
    { title: 'Customers', icon: 'users', current: this.current() === 'Customers' },
    { title: 'Settings', icon: 'cog', current: this.current() === 'Settings' },
  ]);
}
