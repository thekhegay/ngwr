import { Component } from '@angular/core';

import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-blur-reveal-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrBlurReveal, WrTypography],
  template: `<p wrTypography wrBlurReveal>Signal Forms, with nothing in between.</p>`,
})
export default class BlurRevealPreview {}
