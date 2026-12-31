import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCard } from 'ngwr/card';

/** Where the two stripes live: around a corner, in a loading line and in the colour of an empty state. */
@Component({
  selector: 'ngwr-dreybass-stripes',
  templateUrl: './stripes.html',
  styleUrl: './stripes.scss',
  imports: [WrButton, WrCard],
})
export class Stripes {
  protected readonly taken = signal(false);
  protected readonly calling = signal(true);
}
