import { Component } from '@angular/core';

import { ARROW } from '../arrow';

/** Rows of the board on the cover: a city, a gap and a gate. */
const ROWS = ['ASTANA B17', 'TARAZ  C12', 'SEMEY  D08'];

/** A small poster of the `wisskho` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-wisskho-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class WisskhoCover {
  protected readonly arrow = ARROW;
  protected readonly cells = ROWS.flatMap((row, y) =>
    Array.from(row, (sign, x) => ({ sign: sign.trim(), gate: x > 6, x, y })).filter(({ x }) => x !== 6)
  ).map(({ sign, gate, x, y }) => ({ sign, gate, x: 16 + x * 38 - (gate ? 24 : 0), y: 398 + y * 50 }));
}
