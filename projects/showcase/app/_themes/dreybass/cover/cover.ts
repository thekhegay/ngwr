import { Component } from '@angular/core';

import { PhoneBody } from '../body/body';
import { KEYS } from '../keys';

/** A small poster of the `dreybass` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-dreybass-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [PhoneBody],
})
export class DreybassCover {
  /** The pad of the telephone, by the corner of each key. */
  protected readonly keys = KEYS.map(({ sign }, i) => ({
    sign,
    x: 110 + (i % 3) * 96.5,
    y: 182 + Math.floor(i / 3) * 76.75,
  }));
}
