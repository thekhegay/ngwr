import { Component, signal } from '@angular/core';

import { WrCascader, type WrCascaderOption } from 'ngwr/cascader';

@Component({
  selector: 'ngwr-cascader-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrCascader],
  template: `<wr-cascader placeholder="Pick a location" [options]="locations" [(value)]="picked" />`,
})
export default class CascaderPreview {
  protected readonly picked = signal<readonly string[]>(['us', 'ca', 'sf']);
  protected readonly locations: readonly WrCascaderOption[] = [
    {
      value: 'us',
      label: 'United States',
      children: [
        {
          value: 'ca',
          label: 'California',
          children: [
            { value: 'la', label: 'Los Angeles' },
            { value: 'sf', label: 'San Francisco' },
          ],
        },
        { value: 'ny', label: 'New York', children: [{ value: 'nyc', label: 'New York City' }] },
      ],
    },
    {
      value: 'kz',
      label: 'Kazakhstan',
      children: [{ value: 'ala', label: 'Almaty', children: [{ value: 'med', label: 'Medeu' }] }],
    },
  ];
}
