import { Component, signal } from '@angular/core';

import { WrPagination } from 'ngwr/pagination';

@Component({
  selector: 'ngwr-pagination-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrPagination],
  template: `<wr-pagination align="center" [total]="120" [(page)]="page" />`,
})
export default class PaginationPreview {
  protected readonly page = signal(3);
}
