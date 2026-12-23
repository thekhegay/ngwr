import { Component, computed, input } from '@angular/core';

import { layers, type PictureName } from '../pictures';

/** A drawing of the desk in single cells. It keeps its colours in both schemes. */
@Component({
  selector: 'svg[ngwr-howlivan-picture]',
  templateUrl: './picture.html',
  host: { viewBox: '0 0 16 16', 'shape-rendering': 'crispEdges', 'aria-hidden': 'true' },
})
export class Picture {
  readonly name = input.required<PictureName>({ alias: 'ngwr-howlivan-picture' });

  protected readonly layers = computed(() => layers(this.name()));
}
