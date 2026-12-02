import { Component } from '@angular/core';

import { WrAurora } from 'ngwr/animations/aurora';

@Component({
  selector: 'ngwr-aurora-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrAurora],
  template: `<wr-aurora />`,
})
export default class AuroraPreview {}
