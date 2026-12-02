import { Component } from '@angular/core';

import { WrThreadLines } from 'ngwr/animations/thread-lines';

@Component({
  selector: 'ngwr-thread-lines-preview',
  host: { class: 'ngwr-preview ngwr-preview--backdrop' },
  imports: [WrThreadLines],
  template: `<wr-thread-lines />`,
})
export default class ThreadLinesPreview {}
