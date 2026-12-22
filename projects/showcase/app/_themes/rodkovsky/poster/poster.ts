import { Component, signal } from '@angular/core';

import { BlockText } from '../block-text/block-text';
import { drawRays } from '../rays';

/** The poster of the `rodkovsky` page: three plates on rays, and the name on a band. */
@Component({
  selector: 'ngwr-rodkovsky-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [BlockText],
})
export class Poster {
  protected readonly rays = drawRays();
  protected readonly pressed = signal(0);
}
