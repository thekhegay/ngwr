import { Component } from '@angular/core';

import { WrThemeSwitch } from 'ngwr/theme-switch';

@Component({
  selector: 'ngwr-theme-switch-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrThemeSwitch],
  template: `<wr-theme-switch /> <wr-theme-switch variant="toggle" />`,
})
export default class ThemeSwitchPreview {}
