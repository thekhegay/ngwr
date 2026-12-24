import { Component } from '@angular/core';

import { Cat } from '../cat/cat';

/** A small poster of the `tanakoike` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-tanakoike-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [Cat],
})
export class TanakoikeCover {}
