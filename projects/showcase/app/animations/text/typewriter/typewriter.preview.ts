import { Component } from '@angular/core';

import { WrTypewriter } from 'ngwr/animations/typewriter';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-typewriter-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrTypewriter, WrTypography],
  template: `<p wrTypography><wr-typewriter trigger="load" [lines]="lines" /></p>`,
})
export default class TypewriterPreview {
  protected readonly lines: readonly string[] = ['accessible.', 'tree-shakable.', 'zoneless.'];
}
