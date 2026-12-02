import { Component, signal } from '@angular/core';

import { WrSplitter } from 'ngwr/splitter';

@Component({
  selector: 'ngwr-splitter-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrSplitter],
  template: `
    <wr-splitter class="ngwr-demo-frame ngwr-demo-frame--outlined ngwr-demo-frame--clip" [(position)]="position">
      <div class="pane pane--start" wrSplitterStart>Files</div>
      <div class="pane" wrSplitterEnd>Editor</div>
    </wr-splitter>
  `,
  styles: `
    wr-splitter {
      block-size: 9rem;
    }

    .pane {
      padding: var(--wr-space-md);
    }

    .pane--start {
      background: var(--wr-color-fill);
    }
  `,
})
export default class SplitterPreview {
  protected readonly position = signal(40);
}
