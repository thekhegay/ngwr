import { Component, signal } from '@angular/core';

import { WrSortableItem, WrSortableList } from 'ngwr/sortable-list';

@Component({
  selector: 'ngwr-sortable-list-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrSortableItem, WrSortableList],
  template: `
    <wr-sortable-list [(items)]="tasks">
      @for (task of tasks(); track task) {
        <wr-sortable-item>
          <div class="row">
            <span class="index">#{{ $index + 1 }}</span>
            <span>{{ task }}</span>
          </div>
        </wr-sortable-item>
      }
    </wr-sortable-list>
  `,
  styles: `
    .row {
      display: flex;
      align-items: center;
      gap: var(--wr-space-md);
      padding: var(--wr-space-md) var(--wr-space-lg);
      border: 1px solid var(--wr-border-base);
      border-radius: var(--wr-border-radius-base);
      background: var(--wr-color-surface);
    }

    .index {
      min-inline-size: 1.5rem;
      color: var(--wr-color-on-surface-muted);
      font-variant-numeric: tabular-nums;
    }
  `,
})
export default class SortableListPreview {
  protected readonly tasks = signal(['Design the empty state', 'Write release notes', 'Bump the version']);
}
