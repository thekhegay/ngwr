import { afterNextRender, Component, computed, ElementRef, inject, Injector, signal, viewChild } from '@angular/core';

import { WrTag } from 'ngwr/badge';
import { WrBottomNav, type WrBottomNavItem } from 'ngwr/bottom-nav';
import { WrIcon, type WrIconName } from 'ngwr/icon';
import { WrList, WrListItem } from 'ngwr/list';
import { WrSwitch } from 'ngwr/switch';
import type { WrColor } from 'ngwr/theme';

import { Slide } from '../slide/slide';

type View = 'Orders' | 'Settings' | 'Send';
type Status = 'New' | 'Unpaid' | 'Delivered' | 'Cancelled' | 'Sent';

interface Order {
  readonly number: number;
  readonly item: string;
  readonly city: string;
  readonly status: Status;
  readonly amount: number;
}

const STATUS: Readonly<Record<Status, { readonly color: WrColor; readonly sign: WrIconName }>> = {
  New: { color: 'info', sign: 'sign-fresh' },
  Unpaid: { color: 'warning', sign: 'sign-care' },
  Delivered: { color: 'success', sign: 'sign-good' },
  Cancelled: { color: 'danger', sign: 'sign-bad' },
  Sent: { color: 'primary', sign: 'sign-sent' },
};

const TABS: readonly { readonly title: View; readonly icon: WrIconName }[] = [
  { title: 'Orders', icon: 'cart' },
  { title: 'Settings', icon: 'settings' },
  { title: 'Send', icon: 'box' },
];

/** A small shop on a screen drawn for a finger: an order opens, a switch flips, and the slide sends the oldest new order. */
@Component({
  selector: 'ngwr-chaudring-phone',
  templateUrl: './phone.html',
  styleUrl: './phone.scss',
  imports: [Slide, WrBottomNav, WrIcon, WrList, WrListItem, WrSwitch, WrTag],
  host: { class: 'ngwr-phone', role: 'group', 'aria-label': 'A small shop on a phone' },
})
export class Phone {
  private readonly injector = inject(Injector);
  private readonly back = viewChild<ElementRef<HTMLButtonElement>>('backKey');
  private readonly rows = viewChild<string, ElementRef<HTMLElement>>('rows', { read: ElementRef });

  private readonly list = signal<readonly Order[]>([
    { number: 1048, item: 'Teapot and bowls', city: 'Almaty', status: 'New', amount: 49 },
    { number: 1047, item: 'Tablecloth', city: 'Astana', status: 'New', amount: 37 },
    { number: 1046, item: 'Stool, beech', city: 'Shymkent', status: 'Delivered', amount: 78 },
    { number: 1045, item: 'Notebooks', city: 'Almaty', status: 'Cancelled', amount: 9 },
    { number: 1044, item: 'Cup, 300 ml', city: 'Taraz', status: 'Unpaid', amount: 12 },
  ]);
  private readonly number = signal(1048);

  protected readonly orders = computed(() => this.list().map(order => ({ ...order, ...STATUS[order.status] })));
  protected readonly view = signal<View>('Orders');
  /** Whether one order stands over the list. */
  protected readonly open = signal(false);
  protected readonly order = computed(() => this.orders().find(({ number }) => number === this.number())!);
  protected readonly title = computed(() =>
    this.view() === 'Orders' && this.open() ? `No. ${this.number()}` : this.view()
  );

  private readonly waiting = computed(() => this.list().filter(({ status }) => status === 'New'));
  private readonly next = computed(() => this.waiting().at(-1)?.number ?? null);
  protected readonly empty = computed(() => this.next() === null);
  protected readonly ask = computed(() => (this.empty() ? 'All sent' : `slide to send ${this.next()}`));
  protected readonly said = signal('');

  protected readonly tabs = computed<readonly WrBottomNavItem[]>(() =>
    TABS.map(tab => ({
      ...tab,
      current: tab.title === this.view(),
      count: tab.title === 'Orders' ? this.waiting().length : 0,
      countLabel: `${this.waiting().length} new`,
    }))
  );

  protected readonly sound = signal(true);
  protected readonly buzz = signal(false);

  protected show(title: string): void {
    if (title === this.view()) this.open.set(false);
    this.view.set(title as View);
  }

  protected look(number: number): void {
    this.number.set(number);
    this.open.set(true);
    this.focus(() => this.back()?.nativeElement);
  }

  protected close(): void {
    const at = this.list().findIndex(({ number }) => number === this.number());
    this.open.set(false);
    this.focus(() => this.rows()?.nativeElement.querySelectorAll<HTMLElement>('wr-list-item')[at]);
  }

  protected send(): void {
    const sent = this.next();
    this.list.update(list => list.map(order => (order.number === sent ? { ...order, status: 'Sent' } : order)));
    this.said.set(`Order ${sent} is on its way`);
  }

  private focus(target: () => HTMLElement | undefined): void {
    afterNextRender(() => target()?.focus({ preventScroll: true }), { injector: this.injector });
  }
}
