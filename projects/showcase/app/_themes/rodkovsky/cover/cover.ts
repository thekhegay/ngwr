import { Component } from '@angular/core';

import { BlockText } from '../block-text/block-text';
import { drawRays } from '../rays';

/** A small poster of the `rodkovsky` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-rodkovsky-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [BlockText],
})
export class RodkovskyCover {
  protected readonly rays = drawRays();
}
