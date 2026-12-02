import { Component } from '@angular/core';

import { WrFallingLetters } from 'ngwr/animations/falling-letters';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-falling-letters-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrFallingLetters, WrTypography],
  template: `<p wrTypography variant="h4" wrFallingLetters>Click this line and watch it fall.</p>`,
})
export default class FallingLettersPreview {}
