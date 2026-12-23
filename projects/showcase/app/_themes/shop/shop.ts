import { Component, computed, inject, input, signal, ViewEncapsulation } from '@angular/core';

import { Box, ChartNoAxesColumn, Plus, Search, Settings2, ShoppingCart, Users } from 'lucide';
import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrBarChart } from 'ngwr/charts/bar-chart';
import { provideWrIcons, wrLucideIcons, WrIcon, type WrIconName } from 'ngwr/icon';
import { WrInput, WrInputGroup, WrInputPrefix } from 'ngwr/input';
import { WrProgress } from 'ngwr/progress';
import { WrSidebar, type WrSidebarEntry } from 'ngwr/sidebar';
import { WrStatistic } from 'ngwr/statistic';
import { WrTable, WrTableCell, type WrTableColumns } from 'ngwr/table';
import type { WrColor } from 'ngwr/theme';
import { WrToast } from 'ngwr/toast';

import type { ThemeSigns } from '../theme-page/theme-notes';

interface Order {
  readonly number: number;
  readonly item: string;
  readonly shelf: string;
  readonly status: string;
  readonly amount: number;
}

interface Sign {
  readonly color: WrColor;
  readonly icon: keyof ThemeSigns;
}

const STATUS: Readonly<Record<string, Sign>> = {
  New: { color: 'info', icon: 'fresh' },
  Unpaid: { color: 'warning', icon: 'warning' },
  Delivered: { color: 'success', icon: 'success' },
  Cancelled: { color: 'danger', icon: 'danger' },
};

const SHELF: Readonly<Record<string, string>> = {
  Dishes: 'var(--wr-chart-2)',
  Textiles: 'var(--wr-chart-6)',
  Furniture: 'var(--wr-chart-5)',
  Paper: 'var(--wr-chart-4)',
};

/**
 * The office of a small shop, built of plain ngwr parts: an ordinary screen for
 * any theme to wear. A new order takes a cup from the stock.
 */
@Component({
  selector: 'ngwr-theme-shop',
  templateUrl: './shop.html',
  styleUrl: './shop.scss',
  // It turns the rows of `wr-sidebar` into a strip on a phone.
  encapsulation: ViewEncapsulation.None,
  imports: [
    WrBarChart,
    WrButton,
    WrIcon,
    WrInput,
    WrInputGroup,
    WrInputPrefix,
    WrProgress,
    WrSidebar,
    WrStatistic,
    WrTable,
    WrTableCell,
    WrTag,
  ],
  providers: [
    provideWrIcons(
      wrLucideIcons({
        box: Box,
        cart: ShoppingCart,
        chart: ChartNoAxesColumn,
        plus: Plus,
        search: Search,
        settings: Settings2,
        users: Users,
      })
    ),
  ],
})
export class Shop {
  private readonly toast = inject(WrToast);

  /** The page it stands on, which the current row of the menu links to. */
  readonly url = input.required<string>();
  /** Icons of the theme's own for the statuses. Without them a tag shows only its colour. */
  readonly signs = input<ThemeSigns>({});

  private readonly added = signal(0);
  protected readonly search = signal('');

  protected readonly menu = computed<readonly WrSidebarEntry[]>(() => [
    {
      title: 'Orders',
      icon: 'cart',
      count: 128 + this.added(),
      url: [this.url()],
    },
    ...[
      { title: 'Products', icon: 'box' },
      { title: 'Customers', icon: 'users' },
      { title: 'Reports', icon: 'chart' },
      { title: 'Settings', icon: 'settings' },
    ].map(row => ({
      ...row,
      action: () => void this.toast.info(`${row.title}: only the orders are open on this page.`),
    })),
  ]);

  protected readonly count = computed(() => 1248 + this.added());
  protected readonly revenue = computed(() => 37440 + 7 * this.added());

  protected readonly days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  protected readonly channels = [
    { label: 'Website', data: [62, 74, 70, 87, 113, 92, 50] },
    { label: 'Store', data: [38, 44, 38, 47, 64, 72, 48] },
    { label: 'Marketplace', data: [30, 35, 33, 39, 48, 42, 30] },
    { label: 'Wholesale', data: [12, 15, 14, 17, 21, 8, 5] },
  ];

  protected readonly stock = computed(() => [
    { name: 'Cup, 300 ml', left: Math.max(0, 240 - this.added()), room: 300, ...STATUS['Delivered'] },
    { name: 'Teapot', left: 12, room: 100, ...STATUS['Unpaid'] },
    { name: 'Linen tablecloth', left: 96, room: 150, ...STATUS['Delivered'] },
    { name: 'Tea bowl', left: 0, room: 100, ...STATUS['Cancelled'] },
  ]);

  protected readonly columns: WrTableColumns<Order> = {
    number: { title: 'No.' },
    item: { title: 'Item' },
    shelf: { title: 'Shelf' },
    status: { title: 'Status' },
    amount: { title: 'Amount', align: 'end', format: value => `$${Number(value)}` },
  };
  protected readonly orders = signal<readonly Order[]>([
    { number: 1048, item: 'Teapot and two bowls', shelf: 'Dishes', status: 'New', amount: 49 },
    { number: 1047, item: 'Linen tablecloth', shelf: 'Textiles', status: 'Unpaid', amount: 37 },
    { number: 1046, item: 'Stool, beech', shelf: 'Furniture', status: 'Delivered', amount: 78 },
    { number: 1045, item: 'Notebooks, set of 5', shelf: 'Paper', status: 'Cancelled', amount: 9 },
  ]);

  protected sign(status: unknown): Sign {
    return STATUS[String(status)] ?? STATUS['New'];
  }

  protected icon(sign: Sign): WrIconName | null {
    return this.signs()[sign.icon] ?? null;
  }

  protected shelfColor(shelf: unknown): string {
    return SHELF[String(shelf)] ?? '';
  }

  /** The newest four stay on the screen. */
  protected add(): void {
    this.added.update(count => count + 1);
    this.orders.update(orders => {
      const next = { number: orders[0].number + 1, item: 'Cup, 300 ml', shelf: 'Dishes', status: 'New', amount: 7 };
      return [next, ...orders.slice(0, 3)];
    });
  }
}
