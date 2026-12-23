import { Component, input } from '@angular/core';

import type { Vine } from '../drawing';

/** A tendril inside any drawing, in the colours of the lid it lies on. */
@Component({
  selector: 'g[ngwr-yamaeda-vine]',
  templateUrl: './vine.html',
  styleUrl: './vine.scss',
})
export class VineDrawing {
  readonly vine = input.required<Vine>();
}
