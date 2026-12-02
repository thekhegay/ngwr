import { Component } from '@angular/core';

import { WrFluidCursor } from 'ngwr/animations/fluid-cursor';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-fluid-cursor-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrFluidCursor, WrTypography],
  template: `
    <wr-fluid-cursor />
    <p wrTypography variant="h5">Ink under the pointer</p>
  `,
})
export default class FluidCursorPreview {}
