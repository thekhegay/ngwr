import { Component } from '@angular/core';

import { WrSparkline } from 'ngwr/charts/sparkline';

import {
  DocApiComponent,
  type DocCodeFile,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-sparkline-page',
  templateUrl: './sparkline.html',
  imports: [WrSparkline, DocPageComponent, DocSectionComponent, DocSnippetComponent, DocApiComponent],
})
export default class SparklinePageComponent {
  protected readonly data = [12, 18, 9, 22, 30, 25, 27, 35, 32, 41, 38, 45];

  protected readonly gappy = [12, 18, 9, 22, Number.NaN, Number.NaN, 27, 35, 32, Number.NaN, 38, 45];

  protected readonly gapFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-sparkline [data]="latency" ariaLabel="Latency, last 12 hours" />`,
    },
    {
      label: 'TS',
      language: 'angular-ts',
      code: `protected readonly latency = [12, 18, 9, 22, NaN, NaN, 27, 35, 32, NaN, 38, 45];`,
    },
  ];

  protected readonly snippets = {
    states: `<wr-sparkline [data]="data" ariaLabel="Signups" loading />
<wr-sparkline [data]="data" ariaLabel="Signups" error />
<wr-sparkline [data]="[]" ariaLabel="Signups" />`,
    statesTs: `data = [12, 18, 9, 22, 30, 25, 27, 35, 32, 41, 38, 45];`,
    basic: `<wr-sparkline [data]="data" width="100%" height="4rem" />`,
    inline: `<strong>1,284</strong>
<wr-sparkline [data]="data" ariaLabel="Signups, last 30 days" />
<wr-sparkline [data]="data" color="var(--wr-chart-2)" [strokeWidth]="2" ariaLabel="Visits, last 30 days" />`,
    area: `<wr-sparkline [data]="data" [showArea]="true" color="var(--wr-chart-2)" width="100%" height="4rem" />`,
    tooltip: `<wr-sparkline [data]="data" ariaLabel="Signups" />
<wr-sparkline [data]="data" ariaLabel="Signups" [tooltip]="false" />`,
    dataTable: `<wr-sparkline [data]="data" ariaLabel="Signups, last 30 days" dataTable />`,
  };

  protected readonly api = API.WrSparkline;
}
