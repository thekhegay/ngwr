import { Component } from '@angular/core';

import { WrSkeleton } from 'ngwr/skeleton';

@Component({
  selector: 'ngwr-skeleton-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrSkeleton],
  template: `<wr-skeleton [lines]="3" />`,
})
export default class SkeletonPreview {}
