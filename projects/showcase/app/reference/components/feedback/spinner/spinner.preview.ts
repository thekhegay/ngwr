import { Component } from '@angular/core';

import { WrSpinner } from 'ngwr/spinner';

@Component({
  selector: 'ngwr-spinner-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrSpinner],
  template: `<wr-spinner />`,
})
export default class SpinnerPreview {}
