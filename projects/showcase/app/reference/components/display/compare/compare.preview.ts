import { Component, signal } from '@angular/core';

import { WrCompare } from 'ngwr/compare';

@Component({
  selector: 'ngwr-compare-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrCompare],
  template: `
    <wr-compare class="ngwr-demo-frame ngwr-demo-frame--clip" [(position)]="position">
      <img class="before" wrCompareBefore src="/images/image_1.webp" alt="Before" />
      <img wrCompareAfter src="/images/image_1.webp" alt="After" />
    </wr-compare>
  `,
  styles: `
    wr-compare {
      display: block;
      aspect-ratio: 16 / 10;
    }

    .before {
      filter: grayscale(1);
    }
  `,
})
export default class ComparePreview {
  protected readonly position = signal(50);
}
