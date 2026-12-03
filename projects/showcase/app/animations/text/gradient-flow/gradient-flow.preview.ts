import { Component } from '@angular/core';

import { WrGradientFlow } from 'ngwr/animations/gradient-flow';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-gradient-flow-preview',
  host: { class: 'ngwr-preview ngwr-preview--text' },
  imports: [WrGradientFlow, WrTypography],
  template: `<p wrTypography><span wrGradientFlow>ngtrue</span></p>`,
})
export default class GradientFlowPreview {}
