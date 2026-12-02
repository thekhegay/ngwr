import { Component } from '@angular/core';

import { WrDotGrid } from 'ngwr/animations/dot-grid';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-dot-grid-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrDotGrid, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-dot-grid />
      <p wrTypography variant="h5">Move the pointer over this box.</p>
      <p wrTypography variant="small" tone="muted">The dots near it light up and lean away.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class DotGridPreview {}
