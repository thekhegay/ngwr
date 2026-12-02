import { Component } from '@angular/core';

import { WrRippleGrid } from 'ngwr/animations/ripple-grid';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-ripple-grid-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrRippleGrid, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-ripple-grid />
      <p wrTypography variant="h5">Click anywhere in this box.</p>
      <p wrTypography variant="small" tone="muted">A ring runs out from the click.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class RippleGridPreview {}
