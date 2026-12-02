import { Component, signal } from '@angular/core';

import { WrRadio, WrRadioGroup } from 'ngwr/radio';

@Component({
  selector: 'ngwr-radio-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrRadio, WrRadioGroup],
  template: `
    <wr-radio-group aria-label="Plan" [(value)]="plan">
      <wr-radio value="starter">Starter</wr-radio>
      <wr-radio value="team">Team</wr-radio>
      <wr-radio value="enterprise">Enterprise</wr-radio>
    </wr-radio-group>
  `,
})
export default class RadioPreview {
  protected readonly plan = signal('team');
}
