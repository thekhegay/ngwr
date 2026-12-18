import { Component } from '@angular/core';

import { WrLocaleSwitch } from 'ngwr/locale-switch';

@Component({
  selector: 'ngwr-locale-switch-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrLocaleSwitch],
  template: `<wr-locale-switch />`,
})
export default class LocaleSwitchPreview {}
