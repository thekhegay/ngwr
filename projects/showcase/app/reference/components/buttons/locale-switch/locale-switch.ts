import { Component } from '@angular/core';

import { WrLocaleSwitch } from 'ngwr/locale-switch';

import LocaleSwitchPreview from './locale-switch.preview';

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
  selector: 'ngwr-locale-switch-page',
  templateUrl: './locale-switch.html',
  imports: [
    LocaleSwitchPreview,
    DocOverviewComponent,
    WrLocaleSwitch,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class LocaleSwitchPageComponent {
  protected readonly shortLabels = { en: 'EN', ru: 'RU' };

  protected readonly snippets = {
    basic: `<wr-locale-switch />`,
    setup: `provideWrI18n({ availableLocales: ['en', 'ru'] })`,
    labels: `<wr-locale-switch size="sm" [labels]="{ en: 'EN', ru: 'RU' }" />`,
  };

  protected readonly api = API.WrLocaleSwitch;
}
