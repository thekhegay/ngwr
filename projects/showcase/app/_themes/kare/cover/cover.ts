import { Component } from '@angular/core';

import { drawing, pixelPath, PATTERNS } from '../pixels';
import { Word } from '../word/word';

/** A small poster of the `kare` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-kare-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [Word],
})
export class KareCover {
  protected readonly cup = pixelPath(drawing('cup'));
  /** The first covers the desk, the rest lie along its foot. */
  protected readonly patterns = [0, 2, 5, 7, 8, 9, 10].map(i => pixelPath(PATTERNS[i].rows));
}
