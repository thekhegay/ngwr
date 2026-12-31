import { Component } from '@angular/core';

import { coat, plant, PLANT_BOX } from '../drawing';

const [LEFT, TOP, WIDTH, HEIGHT] = [20, 22, 360, 346];

/** A small poster of the `herkins` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-herkins-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class HerkinsCover {
  protected readonly box = PLANT_BOX;
  protected readonly strokes = plant('weed').strokes;
  protected readonly edge = `M${coat(18)
    .map(([x, y]) => `${(LEFT + (x * WIDTH) / 100).toFixed(1)} ${(TOP + (y * HEIGHT) / 100).toFixed(1)}`)
    .join('L')}Z`;
}
