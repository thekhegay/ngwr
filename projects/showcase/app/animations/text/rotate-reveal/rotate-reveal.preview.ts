import { Component } from '@angular/core';

import { WrRotateReveal } from 'ngwr/animations/rotate-reveal';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-rotate-reveal-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrRotateReveal, WrTypography],
  template: `<p wrTypography>Zoneless, SSR-safe, <wr-rotate-reveal [words]="qualities" /></p>`,
})
export default class RotateRevealPreview {
  protected readonly qualities: readonly string[] = ['tree-shakable', 'accessible', 'RTL-ready', 'themeable'];
}
