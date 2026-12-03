import { NgTemplateOutlet } from '@angular/common';
import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPopover } from 'ngwr/popover';

@Component({
  selector: 'ngwr-popover-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [NgTemplateOutlet, WrButton, WrPopover],
  template: `
    <wr-btn color="primary" [wrPopover]="details">Details</wr-btn>
    <ng-template #details>
      <div class="body">
        <strong>Storage</strong>
        <span>12.4 GB of 50 GB used.</span>
      </div>
    </ng-template>
    <!-- The open panel as a picture: the same content in a pane with no dialog role. -->
    <div class="ngwr-demo-open wr-popover-overlay wr-popover-overlay--bottom" inert aria-hidden="true">
      <ng-container [ngTemplateOutlet]="details" />
    </div>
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
