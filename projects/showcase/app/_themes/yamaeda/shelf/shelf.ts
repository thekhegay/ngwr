import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCard } from 'ngwr/card';

import { CamelliaDrawing } from '../camellia/camellia';
import { camellia, vine } from '../drawing';
import { VineDrawing } from '../vine/vine';

/** Four goods from the shop, each on the ground of its own lid. */
@Component({
  selector: 'ngwr-yamaeda-shelf',
  templateUrl: './shelf.html',
  styleUrl: './shelf.scss',
  imports: [CamelliaDrawing, VineDrawing, WrButton, WrCard],
})
export class Shelf {
  protected readonly goods = [
    {
      name: 'Camellia water',
      size: '50 ml',
      price: 29,
      lid: 'mint',
      vine: vine({ from: [0, 190, -0.4], length: 240, side: -1, width: 4.5, bare: true, seed: 3 }),
    },
    {
      name: 'Loose powder',
      size: '30 g',
      price: 19,
      lid: 'powder',
      vine: vine({ from: [200, 180, -2.6], length: 230, side: 1, width: 4.5, bare: true, seed: 8 }),
    },
    {
      name: 'Rice soap',
      size: '100 g',
      price: 6,
      lid: 'ochre',
      vine: vine({ from: [0, 40, 0.3], length: 230, side: 1, width: 4.5, bare: true, seed: 5 }),
    },
    {
      name: 'Night cream',
      size: '40 ml',
      price: 36,
      lid: 'night',
      vine: vine({ from: [200, 30, 2.7], length: 230, side: -1, width: 4.5, bare: true, seed: 6 }),
    },
  ];
  protected readonly flower = camellia(100, 102, 44, 0.2, 9);

  protected readonly basket = signal<readonly string[]>([]);

  protected toggle(name: string): void {
    this.basket.update(names => (names.includes(name) ? names.filter(other => other !== name) : [...names, name]));
  }
}
