import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrInput } from 'ngwr/input';
import { WrPagination } from 'ngwr/pagination';
import { wrQueryParam } from 'ngwr/utils/router';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-utl-wr-query-param-page',
  templateUrl: './wr-query-param.html',
  imports: [
    DocPageComponent,
    DocSectionComponent,
    DocCodeComponent,
    DocSnippetComponent,
    DocApiComponent,
    DocSeeAlsoComponent,
    WrButton,
    WrInput,
    WrPagination,
  ],
})
export default class WrQueryParamPage {
  protected readonly q = wrQueryParam('q', { replaceUrl: true });
  protected readonly page = wrQueryParam('page', { integer: true, min: 1 });

  protected search(event: Event): void {
    this.q.set((event.target as HTMLInputElement).value);
  }

  protected reset(): void {
    this.q.set('');
    this.page.set(1);
  }

  protected readonly snippet = `import { wrQueryParam } from 'ngwr/utils/router';

@Component({
  template: \`
    <input wrInput type="search" [value]="q()" (input)="q.set($any($event.target).value)" />
    <wr-pagination [total]="total()" [(page)]="page" />
  \`,
})
export class Orders {
  readonly q = wrQueryParam('q', { replaceUrl: true });
  readonly page = wrQueryParam('page', { integer: true, min: 1 });
  readonly orders = httpResource<Order[]>(() => \`/api/orders?q=\${this.q()}&page=\${this.page()}\`);
}`;

  protected readonly presetSnippet = `// One of a list: anything else in the address reads as the default.
readonly sort = wrQueryParam('sort', { oneOf: ['asc', 'desc'], default: 'asc' });
readonly size = wrQueryParam('size', { oneOf: [10, 20, 50], default: 10 });

// A whole number: not a number, below min or above max reads as the default.
readonly page = wrQueryParam('page', { integer: true, min: 1 });`;

  protected readonly typedSnippet = `readonly tags = wrQueryParam<string[]>('tags', {
  default: [],
  parse: raw => raw.split(','),
  serialize: tags => tags.join(','),
});

// A string, a number or a boolean needs no serialize: it is String.
readonly on = wrQueryParam<boolean>('on', { default: false, parse: raw => raw === 'true' });

// Refused by the compiler: a number needs a parse.
readonly count = wrQueryParam<number>('count', { default: 1 });`;

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrQueryParam(name, options?)',
      description:
        'A `WritableSignal<string>` linked to the `name` parameter. `options.default` is what an absent parameter reads as and the value that removes it; `options.replaceUrl` replaces the history entry instead of pushing one. Needs an injection context.',
      type: '(name: string, options?: WrQueryParamStringOptions) => WritableSignal<string>',
      default: '-',
    },
    {
      name: 'wrQueryParam<T>(name, options)',
      description:
        'The typed form: `options.default` and `options.parse` are required, and `options.serialize` too unless `T` is a string, a number or a boolean, where it is `String`. A `parse` that throws reads as `default`. `serialize` is called once for `default`, so a value that serializes like it is left out of the address too.',
      type: '<T>(name: string, options: WrQueryParamOptions<T>) => WritableSignal<T>',
      default: '-',
    },
    {
      name: 'wrQueryParam(name, { oneOf, default })',
      description:
        'The preset of a fixed list. The address reads as the listed value it spells, anything else as `default`. A number matches the digits that spell it. No `parse` or `serialize`.',
      type: '<T extends string | number>(name: string, options: WrQueryParamOneOfOptions<T>) => WritableSignal<T>',
      default: '-',
    },
    {
      name: 'wrQueryParam(name, { integer, min, max, default })',
      description:
        'The preset of a whole number, such as a page. `min` is 0 unless given, and `default` is `min` unless given. Not a number, a fraction, or out of range reads as `default`.',
      type: '(name: string, options: WrQueryParamIntegerOptions) => WritableSignal<number>',
      default: '-',
    },
    {
      name: 'WrQueryParamStringOptions',
      description: '`default` (an empty string unless given) and `replaceUrl`.',
      type: '{ default?: string; replaceUrl?: boolean }',
      default: '-',
    },
    {
      name: 'WrQueryParamOptions<T>',
      description:
        '`default`, `parse`, `serialize` and `replaceUrl`. `serialize` is optional for a string, a number or a boolean.',
      type: '{ default: T; parse: (raw: string) => T; serialize: (value: T) => string; replaceUrl?: boolean }',
      default: '-',
    },
    {
      name: 'WrQueryParamOneOfOptions<T>',
      description: '`oneOf`, `default` and `replaceUrl`.',
      type: '{ oneOf: readonly T[]; default: T; replaceUrl?: boolean }',
      default: '-',
    },
    {
      name: 'WrQueryParamIntegerOptions',
      description: '`integer: true`, `min`, `max`, `default` and `replaceUrl`.',
      type: '{ integer: true; min?: number; max?: number; default?: number; replaceUrl?: boolean }',
      default: '-',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Component', title: 'Pagination', url: ['/reference/components', 'pagination'] },
    { kind: 'Component', title: 'Tabs', url: ['/reference/components', 'tabs'] },
    { kind: 'Service', title: 'WrStorage', url: ['/reference/services', 'storage'] },
  ];
}
