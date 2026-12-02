import { Component, signal } from '@angular/core';

import { WrOption, WrSelect } from 'ngwr/select';

@Component({
  selector: 'ngwr-select-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrOption, WrSelect],
  template: `
    <wr-select placeholder="Pick a size" [(value)]="size">
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
export default class SelectPreview {
  protected readonly size = signal<string | null>('md');
}
