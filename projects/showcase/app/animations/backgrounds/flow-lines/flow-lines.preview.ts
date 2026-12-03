import { Component } from '@angular/core';

import { WrFlowLines } from 'ngwr/animations/flow-lines';

@Component({
  selector: 'ngwr-flow-lines-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrFlowLines],
  template: `<wr-flow-lines />`,
})
export default class FlowLinesPreview {}
