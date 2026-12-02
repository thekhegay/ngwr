import { Component, signal } from '@angular/core';

import { WrCarousel, WrCarouselSlide } from 'ngwr/carousel';

@Component({
  selector: 'ngwr-carousel-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrCarousel, WrCarouselSlide],
  template: `
    <wr-carousel class="ngwr-demo-frame ngwr-demo-frame--clip" [(active)]="active">
      @for (slide of slides; track slide.title) {
        <wr-carousel-slide>
          <div class="slide" [style.background]="slide.fill" [style.color]="slide.ink">{{ slide.title }}</div>
        </wr-carousel-slide>
      }
    </wr-carousel>
  `,
  styles: `
    wr-carousel {
      aspect-ratio: 16 / 9;
    }

    .slide {
      display: flex;
      align-items: center;
      justify-content: center;
      block-size: 100%;
      font-size: var(--wr-text-xl);
      font-weight: var(--wr-font-weight-semibold);
    }
  `,
})
export default class CarouselPreview {
  protected readonly active = signal(0);
  protected readonly slides = [
    { title: 'Spring sale', fill: 'var(--wr-color-primary)', ink: 'var(--wr-color-primary-contrast)' },
    { title: 'Free shipping', fill: 'var(--wr-color-success)', ink: 'var(--wr-color-success-contrast)' },
    { title: 'New arrivals', fill: 'var(--wr-color-warning)', ink: 'var(--wr-color-warning-contrast)' },
  ];
}
