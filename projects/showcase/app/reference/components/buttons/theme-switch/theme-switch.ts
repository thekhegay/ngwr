import { Component } from '@angular/core';

import { WrThemeSwitch } from 'ngwr/theme-switch';

import ThemeSwitchPreview from './theme-switch.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-theme-switch-page',
  templateUrl: './theme-switch.html',
  imports: [
    ThemeSwitchPreview,
    DocOverviewComponent,
    WrThemeSwitch,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class ThemeSwitchPageComponent {
  protected readonly snippets = {
    basic: `<wr-theme-switch />`,
    auto: `<wr-theme-switch auto />`,
    toggle: `<wr-theme-switch variant="toggle" size="sm" />
<wr-theme-switch variant="toggle" />
<wr-theme-switch variant="toggle" size="lg" />`,
    labels: `<wr-theme-switch lightLabel="Day" darkLabel="Night" ariaLabel="Colours" />`,
    i18n: `provideWrI18nStaticLoader({
  en: { themeSwitch: { label: 'Theme', light: 'Light', dark: 'Dark', auto: 'System', toggle: 'Dark theme' } },
});`,
  };

  protected readonly api = API.WrThemeSwitch;
}
