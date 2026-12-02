import { Component } from '@angular/core';

import { WrThreadLines } from 'ngwr/animations/thread-lines';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-thread-lines-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrThreadLines, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-thread-lines />
      <p wrTypography variant="h5">Draw the pointer through the threads.</p>
      <p wrTypography variant="small" tone="muted">They part around it and close again.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class ThreadLinesPreview {}
