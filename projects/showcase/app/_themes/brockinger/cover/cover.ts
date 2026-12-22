import { Component } from '@angular/core';

import { drawArcs } from '../arcs';

/** A small poster of the `brockinger` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-brockinger-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class BrockingerCover {
  protected readonly arcs = drawArcs();
}
