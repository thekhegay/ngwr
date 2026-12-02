import { Component, signal } from '@angular/core';

import { WrSwitch } from 'ngwr/switch';

@Component({
  selector: 'ngwr-switch-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrSwitch],
  template: `<wr-switch [(checked)]="enabled">Notifications</wr-switch>`,
})
export default class SwitchPreview {
  protected readonly enabled = signal(true);
}
