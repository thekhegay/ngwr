import { Component } from '@angular/core';

import { WrFallingLetters } from 'ngwr/animations/falling-letters';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-falling-letters-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrFallingLetters, WrTypography],
  template: `<p wrTypography wrFallingLetters>Click this line and watch it fall.</p>`,
})
export default class FallingLettersPreview {}
