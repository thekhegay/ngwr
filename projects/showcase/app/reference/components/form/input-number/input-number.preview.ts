import { Component, signal } from '@angular/core';

import { WrInputNumber } from 'ngwr/input-number';

@Component({
  selector: 'ngwr-input-number-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrInputNumber],
  template: `<wr-input-number ariaLabel="Quantity" [(value)]="quantity" />`,
})
export default class InputNumberPreview {
  protected readonly quantity = signal<number | null>(3);
}
