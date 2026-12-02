import { Component } from '@angular/core';

import { WrFluidCursor } from 'ngwr/animations/fluid-cursor';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-fluid-cursor-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrFluidCursor, WrTypography],
  template: `
    <div class="ngwr-demo-arena ngwr-demo-arena--backdrop">
      <wr-fluid-cursor />
      <p wrTypography variant="h5">Move the pointer here.</p>
      <p wrTypography variant="small" tone="muted">The ink swirls on after the pointer stops.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class FluidCursorPreview {}
