import { Component } from '@angular/core';

import { WrDivider } from 'ngwr/divider';

@Component({
  selector: 'ngwr-divider-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrDivider],
  template: `
    <span>Billing address</span>
    <wr-divider />
    <span>Shipping address</span>
  `,
})
export default class DividerPreview {}
