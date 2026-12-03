import { Component } from '@angular/core';

import { WrDecode } from 'ngwr/animations/decode';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-decode-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrDecode, WrTypography],
  template: `<p wrTypography wrDecode>Release 15.7 is out.</p>`,
})
export default class DecodePreview {}
