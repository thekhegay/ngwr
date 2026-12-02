import { Component } from '@angular/core';

import { WrAurora } from 'ngwr/animations/aurora';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-aurora-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrAurora, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-aurora />
      <p wrTypography variant="h5">Built on the new Angular.</p>
      <p wrTypography variant="small" tone="muted">The curtain hangs from the top edge.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class AuroraPreview {}
