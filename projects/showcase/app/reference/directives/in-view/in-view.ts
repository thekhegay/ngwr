import { Component, signal } from '@angular/core';

import { WrInView } from 'ngwr/directives';
import { WrSkeleton } from 'ngwr/skeleton';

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
  selector: 'ngwr-in-view-page',
  templateUrl: './in-view.html',
  imports: [
    WrInView,
    WrSkeleton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
    DocSeeAlsoComponent,
  ],
})
export default class InViewPage {
  protected readonly seen = signal(false);

  protected readonly total = 30;
  protected readonly rows = signal<readonly number[]>([]);

  protected loadMore(): void {
    const from = this.rows().length;
    this.rows.update(rows => [...rows, ...Array.from({ length: 3 }, (_, i) => from + i + 1)]);
  }

  protected readonly snippets = {
    usage: `<section (wrInView)="seen.set($event)" [wrInViewThreshold]="0.5">…</section>

<img wrInViewOnce (wrInView)="track()" src="hero.webp" alt="" />`,
    loadMore: `@for (row of rows(); track row) {
  <p>Row {{ row }}</p>
}
@if (rows().length < total) {
  <wr-skeleton (wrInView)="$event && loadMore()" [wrInViewKey]="rows().length" />
}`,
    loadMoreTs: `protected readonly total = 30;
protected readonly rows = signal<readonly number[]>([]);

// Three rows a page: less than the box holds, so the skeleton stays on screen.
protected loadMore(): void {
  const from = this.rows().length;
  this.rows.update(rows => [...rows, ...Array.from({ length: 3 }, (_, i) => from + i + 1)]);
}`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: '(wrInView)',
      description: '`true` when the host enters the viewport, `false` when it leaves. Fires on a change only.',
      type: 'boolean',
    },
    {
      name: '[wrInViewThreshold]',
      description: 'Share of the host, from 0 to 1, that must be visible. Read once, on first render.',
      type: 'number',
      default: '0',
    },
    {
      name: '[wrInViewOnce]',
      description: 'Stop watching after the first entry.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: '[wrInViewKey]',
      description:
        'Ask again when this value changes: a host still in view fires `true` once more after the next render. Out of view it does nothing.',
      type: 'unknown',
      default: 'undefined',
    },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    {
      kind: 'Component',
      title: 'Counter',
      url: ['/reference/components', 'counter'],
      description: '`wr-count-up` can wait for its number to scroll into view.',
    },
  ];
}
