import { Component, signal } from '@angular/core';

import { WrResizable } from 'ngwr/resizable';

@Component({
  selector: 'ngwr-resizable-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrResizable],
  template: `
    <div class="ngwr-demo-stage">
      <p class="ngwr-demo-stage__under">Canvas</p>
      <aside class="ngwr-demo-stage__panel" wrResizable [(size)]="size">
        <div class="ngwr-demo-stage__body">Layers</div>
      </aside>
    </div>
  `,
  styles: `
    .ngwr-demo-stage {
      block-size: 10rem;
    }
  `,
})
export default class ResizablePreview {
  protected readonly size = signal<number | null>(null);
}
