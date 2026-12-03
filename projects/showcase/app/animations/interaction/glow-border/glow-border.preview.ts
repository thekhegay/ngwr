import { Component } from '@angular/core';

import { WrGlowBorder } from 'ngwr/animations/glow-border';
import { WrButton } from 'ngwr/button';

@Component({
  selector: 'ngwr-glow-border-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrGlowBorder],
  template: `<button wr-btn outlined size="lg" type="button" wrGlowBorder>Get started</button>`,
  styles: `
    :host {
      padding: var(--wr-space-lg);
    }
  `,
})
export default class GlowBorderPreview {}
