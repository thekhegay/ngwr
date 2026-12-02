import { Component } from '@angular/core';

import { WrCollapse } from 'ngwr/collapse';

@Component({
  selector: 'ngwr-collapse-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrCollapse],
  template: `
    <wr-collapse title="How do I install it?" [open]="true"
      >Add the package, then import the components you use.</wr-collapse
    >
    <wr-collapse title="Does it need a theme?">No. Every component loads the token layer itself.</wr-collapse>
  `,
})
export default class CollapsePreview {}
