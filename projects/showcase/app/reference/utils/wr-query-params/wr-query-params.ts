import { Component } from '@angular/core';

import { WrInput } from 'ngwr/input';
import { WrPagination } from 'ngwr/pagination';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { wrQueryParams } from 'ngwr/utils/router';

import {
  DocApiComponent,
  type DocApiRow,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-utl-wr-query-params-page',
  templateUrl: './wr-query-params.html',
  imports: [
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
    DocSeeAlsoComponent,
    WrInput,
    WrPagination,
    WrSegmented,
  ],
})
export default class WrQueryParamsPage {
  protected readonly statuses: readonly WrSegmentedOption<'all' | 'open' | 'done'>[] = [
    { value: 'all', label: 'All' },
    { value: 'open', label: 'Open' },
    { value: 'done', label: 'Done' },
  ];
  protected readonly filters = wrQueryParams(
    {
      q: {},
      status: { oneOf: ['all', 'open', 'done'], default: 'all' },
      page: { integer: true, min: 1 },
    },
    { resets: ['page'], replaceUrl: true }
  );

  protected readonly snippet = `import { wrQueryParams } from 'ngwr/utils/router';

@Component({
  template: \`
    <input wrInput type="search" [value]="filters().q" (valueInput)="filters.patch({ q: $event })" />
    <wr-segmented
      ariaLabel="Status"
      [options]="statuses"
      [value]="filters().status"
      (valueChange)="filters.patch({ status: $event ?? 'all' })"
    />
    <wr-pagination [total]="total()" [page]="filters().page" (pageChange)="filters.patch({ page: $event })" />
  \`,
})
export class Orders {
  readonly statuses: readonly WrSegmentedOption<'all' | 'open' | 'done'>[] = [
    { value: 'all', label: 'All' },
    { value: 'open', label: 'Open' },
    { value: 'done', label: 'Done' },
  ];
  readonly filters = wrQueryParams(
    {
      q: {},
      status: { oneOf: ['all', 'open', 'done'], default: 'all' },
      page: { integer: true, min: 1 },
    },
    { resets: ['page'] }
  );
  readonly orders = httpResource<Order[]>(() => ({ url: '/api/orders', params: this.filters() }));
}`;

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'wrQueryParams(params, options?)',
      description:
        'A signal of one object, a key for each parameter, with `patch(partial)` to write some of them. Each key takes the options `wrQueryParam` takes. Needs an injection context.',
      type: '<S>(params: S, options?: WrQueryParamsOptions) => WrQueryParamsRef<S>',
      default: '-',
    },
    {
      name: 'options.resets',
      description:
        'Keys set back to their default when a `patch` changes a key outside the list and does not name them: the page of a filter bar.',
      type: 'readonly (keyof S)[]',
      default: '[]',
    },
    {
      name: 'options.replaceUrl',
      description: 'Replace the history entry instead of pushing one, for every key that does not set its own.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'WrQueryParamsRef<S>',
      description: 'The returned signal: the object, plus `patch`.',
      type: 'Signal<WrQueryParamsValue<S>> & { patch(partial: Partial<WrQueryParamsValue<S>>): void }',
      default: '-',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Util', title: 'wrQueryParam', url: ['/reference/utils', 'wr-query-param'] },
    { kind: 'Component', title: 'Pagination', url: ['/reference/components', 'pagination'] },
    { kind: 'Component', title: 'Tabs', url: ['/reference/components', 'tabs'] },
  ];
}
