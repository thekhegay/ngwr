import { Component, signal } from '@angular/core';

import { WrRating } from 'ngwr/rating';

@Component({
  selector: 'ngwr-rating-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrRating],
  template: `<wr-rating [(value)]="rating" />`,
})
export default class RatingPreview {
  protected readonly rating = signal<number | null>(4);
}
