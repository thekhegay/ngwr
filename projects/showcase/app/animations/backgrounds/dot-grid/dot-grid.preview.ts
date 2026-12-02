import { Component } from '@angular/core';

import { WrDotGrid } from 'ngwr/animations/dot-grid';

@Component({
  selector: 'ngwr-dot-grid-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrDotGrid],
  template: `<wr-dot-grid />`,
})
export default class DotGridPreview {}
