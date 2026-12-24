import { Component } from '@angular/core';

/** A small poster of the `ramsive` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-ramsive-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
})
export class RamsiveCover {
  /** The ticks of the scale, from the start of the display to its end. */
  protected readonly ticks = Array.from({ length: 21 }, (_, i) => 90 + i * 6.1);
}
