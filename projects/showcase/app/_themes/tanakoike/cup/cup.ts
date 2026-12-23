import { Component, computed, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrSwitch } from 'ngwr/switch';
import { WrToast } from 'ngwr/toast';

/** A cup and what is sold around it. Take the extras away, and the price falls. */
@Component({
  selector: 'ngwr-tanakoike-cup',
  templateUrl: './cup.html',
  styleUrl: './cup.scss',
  imports: [WrButton, WrSwitch],
})
export class Cup {
  private readonly toast = inject(WrToast);

  protected readonly making = [
    { name: 'Clay', cost: 2 },
    { name: 'Firing', cost: 3 },
    { name: 'Delivery', cost: 2 },
  ];
  protected readonly gift = { name: 'Gift box', cost: 4, on: signal(true) };
  protected readonly gloss = { name: 'Gloss', cost: 2, on: signal(true) };
  protected readonly logo = { name: 'Logo', cost: 1, on: signal(true) };
  protected readonly extras = [this.gift, this.gloss, this.logo];

  private readonly kept = computed(() => this.extras.filter(extra => extra.on()));
  protected readonly bill = computed(() => [...this.making, ...this.kept()]);
  protected readonly total = computed(() => this.bill().reduce((sum, row) => sum + row.cost, 0));
  protected readonly left = computed(() => {
    const count = this.kept().length;
    return count ? `${count} left to take away` : 'Only the cup is left.';
  });

  protected order(): void {
    this.toast.success(`One cup, $${this.total()}. It stays on this page.`);
  }
}
