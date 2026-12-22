import { Component, computed, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrInputNumber } from 'ngwr/input-number';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrToast } from 'ngwr/toast';

const PROGRAMME = [
  { composer: 'Stravinsky', piece: 'Symphony in Three Movements', minutes: 22 },
  { composer: 'Webern', piece: 'Six Pieces for Orchestra', minutes: 12 },
  { composer: 'Bartók', piece: 'Concerto for Orchestra', minutes: 38 },
] as const;

const LONGEST = Math.max(...PROGRAMME.map(item => item.minutes));

/** A concert ticket to buy. It sells nothing. */
@Component({
  selector: 'ngwr-brockinger-ticket',
  templateUrl: './ticket.html',
  styleUrl: './ticket.scss',
  imports: [WrButton, WrInputNumber, WrRadio, WrRadioGroup],
})
export class Ticket {
  private readonly toast = inject(WrToast);

  protected readonly programme = PROGRAMME.map(item => ({ ...item, share: (item.minutes / LONGEST) * 100 }));
  protected readonly seats = [
    { name: 'Stalls', price: 48 },
    { name: 'Circle', price: 32 },
    { name: 'Balcony', price: 20 },
  ];

  protected readonly seat = signal<unknown>('Stalls');
  protected readonly quantity = signal<number | null>(2);

  protected readonly count = computed(() => this.quantity() ?? 1);
  protected readonly total = computed(
    () => (this.seats.find(seat => seat.name === this.seat())?.price ?? 0) * this.count()
  );
  protected readonly action = computed(() => (this.count() === 1 ? 'Buy a ticket' : `Buy ${this.count()} tickets`));

  protected buy(): void {
    this.toast.success(`${String(this.seat())}, $${this.total()}. This hall is only on the poster.`);
  }
}
