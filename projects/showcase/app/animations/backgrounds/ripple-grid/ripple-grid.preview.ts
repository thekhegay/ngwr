import { Component } from '@angular/core';

import { WrRippleGrid } from 'ngwr/animations/ripple-grid';

@Component({
  selector: 'ngwr-ripple-grid-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrRippleGrid],
  template: `<wr-ripple-grid />`,
})
export default class RippleGridPreview {}
