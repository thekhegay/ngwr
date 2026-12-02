import { Component } from '@angular/core';

import { WrBackTop } from 'ngwr/back-top';

@Component({
  selector: 'ngwr-back-top-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrBackTop],
  template: `<wr-back-top />`,
  styles: `
    /* At rest in the flow: the real one is fixed to the viewport and hidden until the page scrolls. */
    wr-back-top {
      position: static;
      opacity: 1;
      pointer-events: auto;
      transform: none;
    }
  `,
})
export default class BackTopPreview {}
