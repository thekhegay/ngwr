import { Component } from '@angular/core';

import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-blur-reveal-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrBlurReveal, WrTypography],
  template: `<p wrTypography variant="h3" wrBlurReveal>Signal Forms, with nothing in between.</p>`,
})
export default class BlurRevealPreview {}
