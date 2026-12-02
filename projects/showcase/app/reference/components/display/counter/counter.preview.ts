import { Component } from '@angular/core';

import { WrCounter } from 'ngwr/counter';

@Component({
  selector: 'ngwr-counter-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrCounter],
  template: `<wr-counter mode="odometer" [value]="123456" />`,
  styles: `
    wr-counter {
      font-size: var(--wr-text-3xl);
      font-weight: var(--wr-font-weight-semibold);
    }
  `,
})
export default class CounterPreview {}
