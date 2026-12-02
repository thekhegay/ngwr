import { Component } from '@angular/core';

import { WrAlert } from 'ngwr/alert';

@Component({
  selector: 'ngwr-alert-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrAlert],
  template: `<wr-alert title="Heads up" message="Your trial ends in 3 days." />`,
})
export default class AlertPreview {}
