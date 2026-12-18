import { Component, computed, signal } from '@angular/core';

import { WrVirtualScroll, type WrVirtualScrollRange } from 'ngwr/virtual-scroll';

import VirtualScrollPreview from './virtual-scroll.preview';

import {
  DocApiComponent,
  type DocApiRow,
  type DocCodeFile,
  type DocControl,
  DocOverviewComponent,
  DocPageComponent,
  DocPlaygroundComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

interface Row {
  readonly id: number;
  readonly label: string;
}

@Component({
  selector: 'ngwr-virtual-scroll-page',
  templateUrl: './virtual-scroll.html',
  imports: [
    VirtualScrollPreview,
    DocOverviewComponent,
    WrVirtualScroll,
    DocPageComponent,
    DocSectionComponent,
    DocPlaygroundComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class VirtualScrollPage {
  protected readonly count = signal(10_000);
  protected readonly itemSize = signal(32);
  protected readonly height = signal(320);

  protected readonly rows = computed<readonly Row[]>(() =>
    Array.from({ length: this.count() }, (_, i) => ({ id: i, label: `Row #${i + 1}` }))
  );

  private readonly pageSize = 50;
  protected readonly feedTotal = 500;
  protected readonly feed = signal<readonly Row[]>(this.page(0));
  protected readonly range = signal<WrVirtualScrollRange | null>(null);

  protected loadPage(): void {
    const from = this.feed().length;
    if (from < this.feedTotal) this.feed.update(rows => [...rows, ...this.page(from)]);
  }

  private page(from: number): readonly Row[] {
    return Array.from({ length: this.pageSize }, (_, i) => ({ id: from + i, label: `Row #${from + i + 1}` }));
  }

  protected readonly snippet = computed(
    () =>
      `<wr-virtual-scroll
  [items]="rows"
  [itemSize]="${this.itemSize()}"
  [height]="${this.height()}"
>
  <ng-template let-row let-i="index">
    <div>{{ i + 1 }}. {{ row.label }}</div>
  </ng-template>
</wr-virtual-scroll>`
  );

  protected readonly controls: readonly DocControl[] = [
    { kind: 'slider', label: 'Items', signal: this.count, min: 100, max: 100_000, step: 100 },
    { kind: 'slider', label: 'Row Height (px)', signal: this.itemSize, min: 20, max: 80, step: 1, unit: 'px' },
    { kind: 'slider', label: 'Viewport (px)', signal: this.height, min: 200, max: 600, step: 20, unit: 'px' },
  ];

  protected readonly snippets = {};

  protected readonly horizontalFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-virtual-scroll orientation="horizontal" [items]="rows" [itemSize]="96" [height]="96">
  <ng-template let-row let-i="index">
    <div class="cell">{{ i + 1 }}</div>
  </ng-template>
</wr-virtual-scroll>`,
    },
    {
      label: 'SCSS',
      language: 'scss',
      code: `.cell {
  display: grid;
  place-items: center;
  width: 96px;
}`,
    },
  ];

  protected readonly pagesFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-virtual-scroll
  [items]="feed()"
  [itemSize]="32"
  [height]="256"
  (rangeChange)="range.set($event)"
  (nearEnd)="loadPage()"
>
  <ng-template let-row>
    <div>{{ row.label }}</div>
  </ng-template>
</wr-virtual-scroll>

@if (range(); as r) {
  <small>Rendered {{ r.start + 1 }} to {{ r.end }} of {{ r.total }} loaded</small>
}`,
    },
    {
      label: 'TS',
      language: 'angular-ts',
      code: `protected readonly feed = signal<readonly Row[]>([]);
protected readonly range = signal<WrVirtualScrollRange | null>(null);

constructor() {
  this.loadPage();
}

// Once per feed().length: it fires again only after the page landed.
protected async loadPage(): Promise<void> {
  const page = await this.api.rows({ offset: this.feed().length, limit: 50 });
  this.feed.update(rows => [...rows, ...page]);
}`,
    },
  ];

  protected readonly api: readonly DocApiRow[] = [
    {
      name: 'items',
      description: 'Items to render. The same array reference triggers no re-layout.',
      type: 'readonly T[]',
      required: true,
    },
    {
      name: 'itemSize',
      description: 'Per-item pixel size along the scroll axis: row height, or item width when horizontal.',
      type: 'number',
      default: '32',
    },
    {
      name: 'height',
      description: 'Viewport height: a number in px, or any CSS length.',
      type: 'number | string',
      default: '256',
    },
    {
      name: 'orientation',
      description: 'Scroll axis. Horizontal lays the items out in one row and follows the text direction.',
      type: `'vertical' | 'horizontal'`,
      default: `'vertical'`,
    },
    {
      name: 'minBufferPx',
      description: 'Pixels of rendered content kept before + after the viewport.',
      type: 'number',
      default: 'itemSize * 4',
    },
    {
      name: 'maxBufferPx',
      description: 'Maximum buffered pixels before recycling rows.',
      type: 'number',
      default: 'itemSize * 8',
    },
    {
      name: 'trackBy',
      description: '`trackBy` for the inner `*cdkVirtualFor`.',
      type: 'TrackByFunction<T>',
      default: 'identity',
    },
    {
      name: 'nearEndThreshold',
      description: 'How many items from the end `(nearEnd)` fires at.',
      type: 'number',
      default: '5',
    },
    {
      name: '(rangeChange)',
      description:
        'The rendered range or the item count changed. The range is what sits in the DOM, buffer included; `end` is exclusive.',
      type: 'WrVirtualScrollRange',
      default: '-',
    },
    {
      name: '(nearEnd)',
      description:
        'The rendered range came within `nearEndThreshold` items of the end. Once per `items().length`; never for an empty list.',
      type: 'WrVirtualScrollRange',
      default: '-',
    },
    {
      name: 'scrollToIndex(i, behavior?)',
      description: 'Programmatically scroll an index into view.',
      type: '(i: number, b?: ScrollBehavior) => void',
      default: '—',
    },
    {
      name: 'scrollToOffset(px, behavior?)',
      description: 'Scroll to a pixel offset.',
      type: '(px: number, b?: ScrollBehavior) => void',
      default: '—',
    },
    {
      name: 'checkViewportSize()',
      description:
        'Re-measure the viewport after a size change the window does not see, such as a split pane or a parent that was hidden.',
      type: '() => void',
      default: '—',
    },
  ];
}
