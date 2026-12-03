import { Component, signal } from '@angular/core';

import { WrLoadState, WrLoadStateContent, type WrLoadStateStatus } from 'ngwr/load-state';

@Component({
  selector: 'ngwr-load-state-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrLoadState, WrLoadStateContent],
  template: `
    <wr-load-state [status]="status()" (retry)="status.set('ready')">
      <ng-template wrLoadStateContent>3 orders loaded.</ng-template>
    </wr-load-state>
  `,
})
export default class LoadStatePreview {
  protected readonly status = signal<WrLoadStateStatus>('error');
}
