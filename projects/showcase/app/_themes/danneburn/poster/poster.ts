import { Component } from '@angular/core';

import { drawWord } from '../word';

/** The poster of the `danneburn` page: the name in one line of one width, on black. */
@Component({
  selector: 'ngwr-danneburn-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
})
export class Poster {
  protected readonly word = drawWord();
}
