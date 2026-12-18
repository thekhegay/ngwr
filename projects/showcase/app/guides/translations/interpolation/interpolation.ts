import { Component, inject, signal } from '@angular/core';

import { WrI18n, WrTPipe } from 'ngwr/i18n';
import { WrInput } from 'ngwr/input';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrTypography } from 'ngwr/typography';

import { DocCodeComponent, DocPageComponent, DocSectionComponent, DocSnippetComponent } from '#core/components';

@Component({
  selector: 'ngwr-translate-interpolation-page',
  templateUrl: './interpolation.html',
  imports: [
    WrInput,
    WrSegmented,
    WrTPipe,
    WrTypography,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
  ],
})
export default class TranslateInterpolationPage {
  private readonly i18n = inject(WrI18n);
  protected readonly locale = this.i18n.locale;
  protected readonly name = signal('Ada');

  protected readonly localeOptions: readonly WrSegmentedOption<string>[] = this.i18n
    .available()
    .map(locale => ({ value: locale, label: locale }));
  protected readonly counts = [1, 2, 5, 21];

  protected use(locale: string | null): void {
    if (locale) this.i18n.use(locale);
  }

  protected onName(event: Event): void {
    this.name.set((event.target as HTMLInputElement).value);
  }

  protected readonly snippets = {
    catalog: `{
  "app": {
    "title": "Welcome",
    "hello": "Hello, {{name}}!",
    "items": "{{count}} item(s) selected"
  }
}`,
    pipe: `<p>{{ 'app.hello' | wrT: { name: user().name } }}</p>
<p>{{ 'app.items' | wrT: { count: selection().length } }}</p>`,
    pluralCatalog: `// ru
{
  "app": {
    "files": {
      "one": "{{count}} файл",    // 1, 21
      "few": "{{count}} файла",   // 2, 3, 4
      "many": "{{count}} файлов", // 5, 11
      "other": "{{count}} файла"  // 1.5
    }
  }
}

// en
{ "app": { "files": { "one": "{{count}} file", "other": "{{count}} files" } } }`,
    plural: `<p>{{ 'app.files' | wrT: { count: files().length } }}</p>`,
    formatter: `import { useI18nFormatter } from 'ngwr/i18n';

const formatItems = useI18nFormatter('app.items', '{{count}} item(s) selected');

formatItems({ count: 3 }); // '3 item(s) selected'`,
  };
}
