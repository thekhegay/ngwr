import { Component, signal } from '@angular/core';

import { WrCheckbox } from 'ngwr/checkbox';

@Component({
  selector: 'ngwr-checkbox-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrCheckbox],
  template: `
    <wr-checkbox [(checked)]="updates">Product updates</wr-checkbox>
    <wr-checkbox [(checked)]="digest">Weekly digest</wr-checkbox>
  `,
  styles: `
    :host {
      align-items: flex-start;
    }
  `,
})
export default class CheckboxPreview {
  protected readonly updates = signal(true);
  protected readonly digest = signal(false);
}
