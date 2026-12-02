import { Component } from '@angular/core';

import { WrList, WrListItem } from 'ngwr/list';

@Component({
  selector: 'ngwr-list-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrList, WrListItem],
  template: `
    <wr-list bordered dividers>
      @for (row of rows; track row.label) {
        <wr-list-item>
          {{ row.label }}
          <span class="meta" ngProjectAs="[wrListItemTrailing]">{{ row.meta }}</span>
        </wr-list-item>
      }
    </wr-list>
  `,
  styles: `
    .meta {
      font-variant-numeric: tabular-nums;
    }
  `,
})
export default class ListPreview {
  protected readonly rows = [
    { label: 'Documents', meta: '128 files' },
    { label: 'Photos', meta: '2,304 files' },
    { label: 'Invoices', meta: '36 files' },
  ];
}
