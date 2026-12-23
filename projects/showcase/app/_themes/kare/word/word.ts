import { Component } from '@angular/core';

import { pixelPath, WORD } from '../pixels';

/** The name in cells with a shadow of dots behind it, so it needs no font. 32 by 11 units. */
@Component({
  selector: 'g[ngwr-kare-word]',
  templateUrl: './word.html',
  styleUrl: './word.scss',
})
export class Word {
  protected readonly cells = pixelPath(WORD);
}
