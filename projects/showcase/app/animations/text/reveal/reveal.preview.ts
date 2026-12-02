import { Component } from '@angular/core';

import { WrReveal } from 'ngwr/animations/reveal';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-reveal-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrReveal, WrTypography],
  template: `<p wrTypography variant="h3"><wr-reveal text="Components that bind straight to Signal Forms." /></p>`,
})
export default class RevealPreview {}
