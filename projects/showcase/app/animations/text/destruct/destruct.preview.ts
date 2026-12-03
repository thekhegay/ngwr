import { Component } from '@angular/core';

import { WrDestruct } from 'ngwr/animations/destruct';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-destruct-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrDestruct, WrTypography],
  template: `<p wrTypography><span wrDestruct>Hover me</span></p>`,
})
export default class DestructPreview {}
