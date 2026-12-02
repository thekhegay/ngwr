import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPopover } from 'ngwr/popover';

@Component({
  selector: 'ngwr-popover-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrPopover],
  template: `
    <wr-btn color="primary" [wrPopover]="details">Details</wr-btn>
    <ng-template #details>
      <div class="body">
        <strong>Storage</strong>
        <span>12.4 GB of 50 GB used.</span>
      </div>
    </ng-template>
  `,
  styles: `
    .body {
      display: grid;
      gap: var(--wr-space-xs);
      padding: var(--wr-space-lg);
    }
  `,
})
export default class PopoverPreview {}
