import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
} from '#core/components';

/** The state-in-the-address guide: tabs, pages, sorts and filters that survive a reload and a shared link. */
@Component({
  selector: 'ngwr-gs-state-in-the-address-page',
  templateUrl: './state-in-the-address.html',
  imports: [RouterLink, DocPageComponent, DocSectionComponent, DocCodeComponent, DocSeeAlsoComponent],
})
export default class StateInTheAddressGuidePage {
  protected readonly snippets = {
    tabs: `import { wrQueryParam } from 'ngwr/utils/router';

@Component({
  imports: [WrTabs, WrTab],
  template: \`
    <wr-tabs [(active)]="tab">
      <wr-tab key="profile" title="Profile">…</wr-tab>
      <wr-tab key="billing" title="Billing">…</wr-tab>
    </wr-tabs>
  \`,
})
export class Account {
  // Default to the first key: a null active writes the first tab into the address on load.
  readonly tab = wrQueryParam<string | null>('tab', {
    default: 'profile',
    parse: raw => raw,
    serialize: tab => tab ?? '',
  });
}`,

    page: `<wr-pagination [total]="total()" [(page)]="page" />

// A page below 1, a fraction or text in the address reads as 1.
readonly page = wrQueryParam('page', { integer: true, min: 1 });`,

    sort: `<wr-table [columns]="columns" [items]="rows()" [(sort)]="sort" />

// ?sort=name:asc,age:desc
readonly sort = wrQueryParam<readonly WrTableSortState[]>('sort', {
  default: [],
  parse: raw =>
    raw
      .split(',')
      .filter(Boolean)
      .map(part => {
        const [key, direction] = part.split(':');
        return { key, direction: direction === 'desc' ? ('desc' as const) : ('asc' as const) };
      }),
  serialize: sort => sort.map(s => \`\${s.key}:\${s.direction}\`).join(','),
});`,

    filters: `import { wrQueryParams } from 'ngwr/utils/router';

@Component({
  template: \`
    <input wrInput type="search" [value]="filters().q" (input)="filters.patch({ q: $any($event.target).value })" />
    <wr-select [value]="filters().status" (valueChange)="filters.patch({ status: $event })">…</wr-select>
    <wr-pagination [total]="total()" [page]="filters().page" (pageChange)="filters.patch({ page: $event })" />
  \`,
})
export class Orders {
  readonly filters = wrQueryParams(
    {
      q: {},
      status: { oneOf: ['all', 'open', 'done'], default: 'all' },
      page: { integer: true, min: 1 },
    },
    { resets: ['page'], replaceUrl: true }
  );
  readonly orders = httpResource<Order[]>(() => ({ url: '/api/orders', params: this.filters() }));
}`,
  };

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Util', title: 'wrQueryParam', url: ['/reference/utils', 'wr-query-param'] },
    { kind: 'Util', title: 'wrQueryParams', url: ['/reference/utils', 'wr-query-params'] },
    { kind: 'Component', title: 'Tabs', url: ['/reference/components', 'tabs'] },
    { kind: 'Component', title: 'Pagination', url: ['/reference/components', 'pagination'] },
    { kind: 'Component', title: 'Table', url: ['/reference/components', 'table'] },
    { kind: 'Component', title: 'Select', url: ['/reference/components', 'select'] },
  ];
}
