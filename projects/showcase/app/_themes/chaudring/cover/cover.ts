import { Component } from '@angular/core';

/** A small poster of the `chaudring` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-chaudring-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class ChaudringCover {
  protected readonly stripes = Array.from({ length: 58 }, (_, i) => `M${i * 7 + 6} 0V500`).join('');
  protected readonly rows = [
    { word: 'Gloss', y: 212 },
    { word: 'Stripes', y: 270 },
  ];
}
