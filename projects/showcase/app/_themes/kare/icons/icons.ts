import { Component, signal } from '@angular/core';

import { drawing, type Drawing, pixelPath } from '../pixels';
import { Window } from '../window/window';

const SET: readonly (readonly [Drawing, string])[] = [
  ['box', 'Stock'],
  ['cart', 'Orders'],
  ['people', 'Clients'],
  ['chart', 'Reports'],
  ['doc', 'Contract'],
  ['cup', 'Cup'],
  ['home', 'Address'],
  ['bell', 'Calls'],
  ['gear', 'Settings'],
  ['search', 'Search'],
  ['copy', 'Copy'],
  ['trash', 'Bin'],
];

/** Twelve drawings in a window. The chosen one is its own negative. */
@Component({
  selector: 'ngwr-kare-icons',
  templateUrl: './icons.html',
  styleUrl: './icons.scss',
  imports: [Window],
})
export class Icons {
  protected readonly icons = SET.map(([key, name]) => ({ name, path: pixelPath(drawing(key)) }));
  protected readonly chosen = signal('Stock');
}
