import { Component } from '@angular/core';

import { WrLightbox } from 'ngwr/lightbox';

@Component({
  selector: 'ngwr-lightbox-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrLightbox],
  template: `<wr-lightbox src="/images/image_1.webp" alt="Portrait in two tones" aspectRatio="3 / 2" />`,
  styles: `
    wr-lightbox {
      inline-size: 12rem;
    }
  `,
})
export default class LightboxPreview {}
