import { Component, signal } from '@angular/core';

import { WrCarousel, WrCarouselSlide } from 'ngwr/carousel';

import CarouselPreview from './carousel.preview';

import {
  DocApiComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-carousel-page',
  templateUrl: './carousel.html',
  imports: [
    CarouselPreview,
    DocOverviewComponent,
    WrCarousel,
    WrCarouselSlide,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class CarouselPageComponent {
  protected readonly idx = signal(0);

  // Intent tokens, so each label takes its fill's `-contrast` colour.
  protected readonly slides = (
    [
      ['Spring sale', 'primary'],
      ['Last day', 'danger'],
      ['Free shipping', 'success'],
      ['New arrivals', 'warning'],
    ] as const
  ).map(([title, intent]) => ({
    title,
    fill: `var(--wr-color-${intent})`,
    ink: `var(--wr-color-${intent}-contrast)`,
  }));

  protected readonly snippet = `<wr-carousel [(active)]="i" autoplay pauseButton style="aspect-ratio: 16 / 9">
  <wr-carousel-slide>Spring sale</wr-carousel-slide>
  <wr-carousel-slide>Last day</wr-carousel-slide>
  <wr-carousel-slide>Free shipping</wr-carousel-slide>
  <wr-carousel-slide>New arrivals</wr-carousel-slide>
</wr-carousel>`;

  protected readonly api = API.WrCarousel;

  protected readonly slideApi = API.WrCarouselSlide;
}
