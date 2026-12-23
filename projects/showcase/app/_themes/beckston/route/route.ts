import { Component, computed, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';

/** A parcel on its way: what goes in order is a line, and the ring is where it is now. */
@Component({
  selector: 'ngwr-beckston-route',
  templateUrl: './route.html',
  styleUrl: './route.scss',
  imports: [WrButton],
})
export class Route {
  protected readonly stops = [
    { name: 'Ordered', time: '09:12' },
    { name: 'Packed', time: '10:40' },
    { name: 'Warehouse', time: '11:05' },
    { name: 'On the way', time: '12:30' },
    { name: 'Delivered', time: 'by 18:00' },
  ];

  protected readonly at = signal(3);
  protected readonly last = computed(() => this.at() === this.stops.length - 1);
  protected readonly left = computed(() => {
    const left = this.stops.length - 1 - this.at();
    if (!left) return 'End of the line. The parcel is with the customer.';
    return left === 1 ? '1 stop left' : `${left} stops left`;
  });

  protected next(): void {
    this.at.update(at => (at + 1) % this.stops.length);
  }

  protected back(): void {
    this.at.update(at => Math.max(0, at - 1));
  }
}
