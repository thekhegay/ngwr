import { Component } from '@angular/core';

import { Word } from '../word/word';

/** A small poster of the `ratzlaff` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-ratzlaff-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [Word],
})
export class RatzlaffCover {
  protected readonly orbs = [
    { x: 72, tint: '#d37b00', near: 0 },
    { x: 136, tint: '#40a85f', near: 0.5 },
    { x: 200, tint: '#348dda', near: 1 },
    { x: 264, tint: '#8259bd', near: 0.5 },
    { x: 328, tint: '#c64569', near: 0 },
  ];
}
