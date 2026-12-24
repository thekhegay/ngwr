import { Component } from '@angular/core';

/** The last part of the trail, on the sheet of `images/relief-summit.webp`. */
const BEHIND =
  'M704 275.8L708.3 272L712.5 268.1L716.5 264L720.7 260L724.9 256.2L729.6 252.9L734.9 250.6L740.3 249L745.6 246.7';
const AHEAD =
  'M745.6 246.7L750.8 244.2L756.2 242.2L761.8 241.6L767.6 241.8L773.2 243L778.4 245.3L783.3 248.3L787.8 251.8L792.2 255.6L796.6 259.2L801.4 262.4L806.4 265.2L811.5 267.8L816.9 269.8L822.5 271L828.2 271.4L833.9 271.4L839.7 271.5L845.4 272L850.9 273.7L856 276.2L861.3 278.4L866.9 279.2L872.6 278.4L878.2 277.2L883.9 277.3L889.5 278.5L895.1 279.9L900.6 281.6L905.8 283.9L911 286.5L916.5 288L922.2 288.5L927.9 288.6L933.6 288.6L939.4 288.6L945.1 288.6L950.9 288.6L956.6 288.6L962.3 288.6';

/** A small poster of the `imhof` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-imhof-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class ImhofCover {
  protected readonly trail = BEHIND + AHEAD.replace('M', 'L');
  /** Where the walker goes under the pointer. */
  protected readonly climb = `path('${AHEAD}')`;
}
