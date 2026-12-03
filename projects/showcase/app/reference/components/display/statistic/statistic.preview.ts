import { Component } from '@angular/core';

import { WrStatistic } from 'ngwr/statistic';

@Component({
  selector: 'ngwr-statistic-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrStatistic],
  template: `
    <wr-statistic label="Active users" [value]="12345" />
    <wr-statistic label="Revenue" prefix="$" [value]="9512" [delta]="12.4" />
  `,
  styles: `
    :host {
      align-items: flex-start;
      gap: var(--wr-space-xl);
    }
  `,
})
export default class StatisticPreview {}
