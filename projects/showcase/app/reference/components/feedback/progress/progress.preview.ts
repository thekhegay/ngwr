import { Component } from '@angular/core';

import { WrProgress } from 'ngwr/progress';

@Component({
  selector: 'ngwr-progress-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrProgress],
  template: `<wr-progress [value]="42" />`,
})
export default class ProgressPreview {}
