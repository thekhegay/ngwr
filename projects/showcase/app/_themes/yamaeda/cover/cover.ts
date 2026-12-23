import { Component } from '@angular/core';

import { CamelliaDrawing } from '../camellia/camellia';
import { camellia, leaf, vine } from '../drawing';
import { VineDrawing } from '../vine/vine';

/** A small poster of the `yamaeda` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-yamaeda-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [CamelliaDrawing, VineDrawing],
})
export class YamaedaCover {
  protected readonly vines = [
    vine({ from: [-10, 330, -1.1], length: 470, side: 1, width: 7, seed: 4, root: 0.0022, late: 3.2, twigs: 0.85 }),
    vine({ from: [410, 40, 2.6], length: 300, side: -1, width: 5, seed: 12, root: -0.002, twigs: 0.7 }),
  ];
  protected readonly leaves = [
    leaf([316, 268, -0.5], 118, 28),
    leaf([316, 268, 2.5], 118, 28),
    leaf([316, 268, 1.1], 104, 25),
  ];
  protected readonly flower = camellia(316, 262, 74, 0.4, 3);
}
