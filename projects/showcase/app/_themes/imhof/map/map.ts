import { Component, input } from '@angular/core';

import { LAKE, PEAKS, RIVERS, type Stop, STOPS, TRAIL } from '../terrain';

let maps = 0;

/** The sheet of the `imhof` page, or the part of it that the `viewBox` of its `svg` frames. */
@Component({
  selector: 'svg[ngwr-imhof-map]',
  templateUrl: './map.html',
  styleUrl: './map.scss',
})
export class ReliefMap {
  /** Where the walker stands on the trail. Without it the sheet is bare relief. */
  readonly stop = input<Stop | null>(null);

  /** The name of the lake follows a line, and a line is found by its id. */
  protected readonly id = `ngwr-imhof-lake-${maps++}`;
  protected readonly lake = LAKE;
  protected readonly rivers = RIVERS;
  protected readonly trail = TRAIL;
  protected readonly peaks = PEAKS.map(peak => ({ ...peak, text: peak.height.toLocaleString('en-US') }));
  protected readonly pier = STOPS[0];
}
