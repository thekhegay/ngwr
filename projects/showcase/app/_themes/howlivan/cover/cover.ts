import { Component } from '@angular/core';

import { Picture } from '../picture/picture';

import { Plate } from './plate/plate';

const CELL = 24;

/** A game under way: a dot is a closed cell, a space an open one with nothing near. */
const GAME = ['  1....', ' 12....', ' 1.....', ' 123...', '  1....'];

/** A small poster of the `howlivan` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-howlivan-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [Picture, Plate],
})
export class HowlivanCover {
  protected readonly side = CELL;
  protected readonly cells = GAME.flatMap((row, y) =>
    Array.from(row, (sign, x) => ({ sign, x: x * CELL, y: y * CELL }))
  );

  protected readonly windows = [
    { name: 'About', x: 24, y: 28, width: 352, height: 232, live: true },
    { name: 'Mines', x: 186, y: 276, width: 190, height: 172, live: false },
  ];
  protected readonly signs = ['M3 11h6', 'M2.5 3h9v8.5h-9zM2.5 4.5h9', 'M3 3l8 8M11 3l-8 8'];
  protected readonly icons = [
    { name: 'mine', label: 'Mines', y: 282 },
    { name: 'folder', label: 'Postcards', y: 368 },
  ] as const;
}
