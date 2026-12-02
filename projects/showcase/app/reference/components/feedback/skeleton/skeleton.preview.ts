import { Component } from '@angular/core';

import { WrSkeleton } from 'ngwr/skeleton';

@Component({
  selector: 'ngwr-skeleton-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrSkeleton],
  template: `
    <wr-skeleton />
    <wr-skeleton />
    <wr-skeleton />
  `,
  styles: `
    :host {
      gap: var(--wr-space-sm);
    }
  `,
})
export default class SkeletonPreview {}
