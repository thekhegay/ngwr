import { Component, DestroyRef, inject, signal } from '@angular/core';

import { WrLoadState, type WrLoadStateStatus } from 'ngwr/load-state';

@Component({
  selector: 'ngwr-load-state-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrLoadState],
  template: `<wr-load-state [status]="status()" (retry)="retry()" />`,
})
export default class LoadStatePreview {
  protected readonly status = signal<WrLoadStateStatus>('error');
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected retry(): void {
    this.status.set('loading');
    this.timer = setTimeout(() => this.status.set('error'), 1200);
  }
}
