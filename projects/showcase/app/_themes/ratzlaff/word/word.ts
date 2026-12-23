import { Component } from '@angular/core';

/** The name in gel, drawn with a round pen, so it needs no font. 556 by 144, from -16 and -4. */
@Component({
  selector: 'g[ngwr-ratzlaff-word]',
  templateUrl: './word.html',
  styleUrl: './word.scss',
})
export class Word {
  /** The middle of the pen, letter by letter. */
  protected readonly letters = [
    'M0 120V58m0 34a34 34 0 0 1 34-34',
    'M118 120V58m0 31a31 31 0 1 1-62 0a31 31 0 1 1 62 0',
    'M162 24V96a24 24 0 0 0 24 24h2M148 58h38',
    'M214 58h46l-46 62h48',
    'M296 14V120',
    'M392 120V58m0 31a31 31 0 1 1-62 0a31 31 0 1 1 62 0',
    'M434 120V40a26 26 0 0 1 26-26h4M420 58h38',
    'M494 120V40a26 26 0 0 1 26-26h4M480 58h38',
  ].join('');
}
