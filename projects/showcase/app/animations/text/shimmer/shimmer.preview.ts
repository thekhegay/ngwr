import { Component } from '@angular/core';

import { WrShimmer } from 'ngwr/animations/shimmer';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-shimmer-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrShimmer, WrTypography],
  template: `<p wrTypography variant="h3"><span class="band" wrShimmer>A band of light across the glyphs.</span></p>`,
  styles: `
    .band {
      --wr-shimmer-peak: var(--wr-color-primary-ink);
    }
  `,
})
export default class ShimmerPreview {}
