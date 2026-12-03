import { Component, signal } from '@angular/core';

import { WrPullToRefresh } from 'ngwr/pull-to-refresh';

@Component({
  selector: 'ngwr-pull-to-refresh-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrPullToRefresh],
  template: `
    <!-- tabindex: the rows are plain text, so the scroll container takes focus itself -->
    <wr-pull-to-refresh
      class="ngwr-demo-frame ngwr-demo-frame--outlined"
      tabindex="0"
      [refreshing]="refreshing()"
      (refresh)="reload()"
    >
      @for (item of items; track item) {
        <div class="row">{{ item }}</div>
      }
    </wr-pull-to-refresh>
  `,
  styles: `
    wr-pull-to-refresh {
      block-size: 10rem;
    }

    .row {
      padding: var(--wr-space-md) var(--wr-space-lg);
      border-bottom: 1px solid var(--wr-border-base);
    }
  `,
})
export default class PullToRefreshPreview {
  protected readonly items = [
    'Invoice 1042 paid',
    'New sign-in from Berlin',
    'Backup finished',
    'Plan renewed',
    'Card expires soon',
  ];
  protected readonly refreshing = signal(false);

  protected reload(): void {
    this.refreshing.set(false);
  }
}
