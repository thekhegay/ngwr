import { Component } from '@angular/core';

import { WrGlitch } from 'ngwr/animations/glitch';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-glitch-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrGlitch, WrTypography],
  template: `<p wrTypography wrGlitch>Hover me</p>`,
})
export default class GlitchPreview {}
