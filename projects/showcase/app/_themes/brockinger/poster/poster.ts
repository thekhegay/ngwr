import { Component } from '@angular/core';

import { drawArcs } from '../arcs';

/** The poster of the `brockinger` page: the catalog as arcs on red. */
@Component({
  selector: 'ngwr-brockinger-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
})
export class Poster {
  protected readonly arcs = drawArcs();
  protected readonly legend = [...this.arcs].reverse();
}
