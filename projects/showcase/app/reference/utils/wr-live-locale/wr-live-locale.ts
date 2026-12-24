import { Component } from '@angular/core';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-utl-wr-live-locale-page',
  templateUrl: './wr-live-locale.html',
  imports: [DocPageComponent, DocSectionComponent, DocCodeComponent, DocApiComponent],
})
export default class WrLiveLocalePage {
  protected readonly snippet = `import { computed } from '@angular/core';
import { wrLocale } from 'ngwr/utils';

private readonly locale = wrLocale();

// Rewritten when the app calls WrI18n.use().
protected readonly price = computed(() =>
  new Intl.NumberFormat(this.locale(), { style: 'currency', currency: 'EUR' }).format(this.amount())
);`;

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'WR_LIVE_LOCALE',
      description:
        'The interface language of `provideWrI18n()`, the signal `WrI18n.locale`. Not provided without `provideWrI18n()`.',
      type: 'InjectionToken<Signal<string>>',
      default: '-',
    },
    {
      name: 'wrLocale',
      description:
        'The interface language, or `LOCALE_ID` while that is a region of it (`de-CH` of `de`) or the language is not a BCP 47 tag. Call it in an injection context. Since 17.12.',
      type: '() => Signal<string>',
      default: '-',
    },
  ];
}
