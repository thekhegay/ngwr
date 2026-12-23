import { Component, signal } from '@angular/core';

import { WrPlural } from 'ngwr/pipes';
import { WrSlider } from 'ngwr/slider';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-pipe-wr-plural-page',
  templateUrl: './wr-plural.html',
  imports: [
    WrPlural,
    WrSlider,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class WrPluralPipePage {
  protected readonly count = signal(1);

  // `wr-slider` emits a tuple in range mode; this demo has one thumb.
  protected setCount(value: number | readonly [number, number]): void {
    if (typeof value === 'number') this.count.set(value);
  }

  protected readonly en = { one: 'comment', other: 'comments' } as const;
  protected readonly ru = { one: 'файл', few: 'файла', other: 'файлов' } as const;

  protected readonly snippets = {
    usage: `{{ 1 | wrPlural: { one: 'comment', other: 'comments' } }}
<!-- "1 comment" -->

{{ 5 | wrPlural: { one: 'файл', few: 'файла', other: 'файлов' } : { locale: 'ru' } }}
<!-- "5 файлов" -->

{{ count() | wrPlural: forms : { includeValue: false } }}
<!-- word only -->`,
    fn: `import { wrFormatPlural } from 'ngwr/pipes';

wrFormatPlural(1, 'en', { one: 'comment', other: 'comments' });          // "1 comment"
wrFormatPlural(5, 'ru', { one: 'файл', few: 'файла', other: 'файлов' }); // "5 файлов"`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrPlural',
      description: 'Picks the word form through `Intl.PluralRules`. A missing form falls back to `other`.',
      type: '(value: number | null | undefined, forms: WrPluralForms, options: WrPluralOptions = {}) => string',
      default: '—',
    },
    {
      name: 'wrFormatPlural',
      description: 'The pipe as a function, in the locale given. `options.locale` still wins.',
      type: '(value: number | null | undefined, locale: string, forms: WrPluralForms, options: WrPluralOptions = {}) => string',
      default: '—',
    },
    {
      name: 'options.includeValue',
      description: 'Print the count before the word.',
      type: 'boolean',
      default: 'true',
    },
    {
      name: 'options.locale',
      description: 'Locale override; the pipe defaults to the interface language, else `LOCALE_ID`.',
      type: 'string',
      default: 'wrLocale()',
    },
  ];
}
