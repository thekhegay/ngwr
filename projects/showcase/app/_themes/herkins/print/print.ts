import { Component, computed, input } from '@angular/core';

import { coat, plantId, type PlantName } from '../drawing';

const EDGE = `polygon(${coat(18)
  .map(([x, y]) => `${x.toFixed(1)}% ${y.toFixed(1)}%`)
  .join(',')})`;

/** A plant on a coat laid on with a brush. The page draws its plants in `Plants`. */
@Component({
  selector: 'ngwr-herkins-print',
  templateUrl: './print.html',
  styleUrl: './print.scss',
  host: { '[style.clip-path]': 'edge' },
})
export class Print {
  readonly plant = input.required<PlantName>();

  protected readonly edge = EDGE;
  protected readonly href = computed(() => `#${plantId(this.plant())}`);
}
