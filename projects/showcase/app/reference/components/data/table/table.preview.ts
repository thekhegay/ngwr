import { Component, computed, signal } from '@angular/core';

import { WrTable, type WrTableColumns, type WrTableSortState, wrSortRows } from 'ngwr/table';

@Component({
  selector: 'ngwr-table-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrTable],
  template: `<wr-table [columns]="columns" [items]="sorted()" [(sort)]="sort" />`,
})
export default class TablePreview {
  protected readonly columns: WrTableColumns = {
    name: { title: 'Name', sortable: true },
    email: { title: 'Email' },
    role: { title: 'Role' },
  };
  protected readonly rows: readonly Record<string, unknown>[] = [
    { name: 'Mira Okafor', email: 'mira@acme.dev', role: 'Admin' },
    { name: 'Tomas Lindqvist', email: 'tomas@acme.dev', role: 'Editor' },
    { name: 'Lena Brandt', email: 'lena@acme.dev', role: 'Viewer' },
  ];
  protected readonly sort = signal<readonly WrTableSortState[]>([]);
  protected readonly sorted = computed(() => wrSortRows(this.rows, this.sort()));
}
