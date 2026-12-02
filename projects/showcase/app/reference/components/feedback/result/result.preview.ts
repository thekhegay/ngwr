import { Component } from '@angular/core';

import { WrResult } from 'ngwr/result';

@Component({
  selector: 'ngwr-result-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrResult],
  template: `<wr-result
    type="success"
    title="Payment received"
    description="A receipt is on its way to your inbox."
  />`,
})
export default class ResultPreview {}
