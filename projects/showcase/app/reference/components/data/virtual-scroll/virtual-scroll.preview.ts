import { Component } from '@angular/core';

import { WrVirtualScroll } from 'ngwr/virtual-scroll';

@Component({
  selector: 'ngwr-virtual-scroll-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrVirtualScroll],
  template: `
    <wr-virtual-scroll class="ngwr-demo-frame ngwr-demo-frame--outlined" [items]="rows" [itemSize]="32" [height]="160">
      <ng-template let-row>
        <div class="row">{{ row }}</div>
      </ng-template>
    </wr-virtual-scroll>
  `,
  styles: `
    .row {
      block-size: 32px;
      padding-inline: var(--wr-space-lg);
      border-bottom: 1px solid var(--wr-border-base);
      line-height: 32px;
      font-variant-numeric: tabular-nums;
    }
  `,
})
export default class VirtualScrollPreview {
  protected readonly rows: readonly string[] = Array.from({ length: 10_000 }, (_, i) => `Order #${10_001 + i}`);
}
