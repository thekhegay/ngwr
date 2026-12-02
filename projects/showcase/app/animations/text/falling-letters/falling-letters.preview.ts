import { Component } from '@angular/core';

import { WrFallingLetters } from 'ngwr/animations/falling-letters';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-falling-letters-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrFallingLetters, WrTypography],
  template: `
    <div class="ngwr-demo-arena">
      <p wrTypography variant="h4" wrFallingLetters>Click this line and watch it fall.</p>
    </div>
  `,
  styles: `
    .ngwr-demo-arena {
      min-block-size: 11rem;
    }
  `,
})
export default class FallingLettersPreview {}
