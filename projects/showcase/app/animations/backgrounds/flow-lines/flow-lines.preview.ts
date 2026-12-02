import { Component } from '@angular/core';

import { WrFlowLines } from 'ngwr/animations/flow-lines';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-flow-lines-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrFlowLines, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-flow-lines />
      <p wrTypography variant="h5">Move the pointer through the field.</p>
      <p wrTypography variant="small" tone="muted">The lines give way and spring back.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class FlowLinesPreview {}
