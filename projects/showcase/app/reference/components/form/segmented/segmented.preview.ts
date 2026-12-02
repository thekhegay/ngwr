import { Component, signal } from '@angular/core';

import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';

@Component({
  selector: 'ngwr-segmented-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrSegmented],
  template: `<wr-segmented [options]="options" [(value)]="range" />`,
})
export default class SegmentedPreview {
  protected readonly range = signal('week');
  protected readonly options: readonly WrSegmentedOption<string>[] = [
    { value: 'day', label: 'Day' },
    { value: 'week', label: 'Week' },
    { value: 'month', label: 'Month' },
  ];
}
