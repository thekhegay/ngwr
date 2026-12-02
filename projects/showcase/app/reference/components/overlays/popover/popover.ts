import { Component, signal } from '@angular/core';

import { Pencil, Trash2 } from 'lucide';
import { WrButton } from 'ngwr/button';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrPopover, WrTooltip } from 'ngwr/popover';

import PopoverPreview from './popover.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-popover-page',
  templateUrl: './popover.html',
  imports: [
    PopoverPreview,
    DocOverviewComponent,
    WrButton,
    WrPopover,
    WrTooltip,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
  providers: [provideWrIcons(wrLucideIcons({ pencil: Pencil, trash: Trash2 }))],
})
export default class PopoverPageComponent {
  protected readonly off = signal(true);

  protected readonly snippets = {
    disabled: `<!-- A tooltip only where the label is cut short -->
<wr-btn [wrPopover]="name" mode="tooltip" [wrPopoverDisabled]="!truncated()">{{ name }}</wr-btn>`,
    basic: `<wr-btn [wrPopover]="info">Details</wr-btn>

<ng-template #info>
  <div style="padding: 1rem; max-width: 16rem">
    Anything you can render in a template.
  </div>
</ng-template>`,
    hover: `<wr-btn [wrPopover]="card" trigger="hover">Hover me</wr-btn>`,
    positions: `<wr-btn [wrPopover]="hint" position="right">Right</wr-btn>`,
    iconOnly: `<!-- One string: the accessible name and the tooltip -->
<wr-btn icon="pencil" [wrPopover]="'Edit'" mode="tooltip" />

<!-- Your own name wins; the tooltip then describes -->
<wr-btn icon="trash" aria-label="Delete file" [wrPopover]="'Cannot be undone'" mode="tooltip" />`,
    shortForm: `<wr-btn icon="trash" wrTooltip="Delete" />
<wr-btn wrTooltip="Save changes" position="bottom">Save</wr-btn>`,
    tooltip: `<wr-btn [wrPopover]="'Save changes'" mode="tooltip" position="top">Save</wr-btn>`,
    origin: `@Component({
  imports: [WrPopover],
  template: \`
    <ul (mouseover)="point($event)">
      @for (file of files; track file.path) {
        <li [attr.data-path]="file.path">{{ file.name }}</li>
      }
    </ul>
    @if (shown(); as tip) {
      <span hidden [wrPopover]="tip.text" mode="tooltip" [wrPopoverOrigin]="tip.el"></span>
    }
  \`,
})
export class Files {
  protected readonly shown = signal<{ el: HTMLElement; text: string } | null>(null);

  // The tooltip then follows the item's own hover and focus. It names nothing:
  // aria-describedby stays on the host, so the item needs its own name.
  protected point(event: Event): void {
    const el = (event.target as Element).closest<HTMLElement>('li');
    if (el) this.shown.set({ el, text: el.dataset['path'] ?? '' });
  }
}`,
    tooltipDelays: `<wr-btn
  [wrPopover]="'Slow to appear'"
  mode="tooltip"
  [showDelay]="500"
  [hideDelay]="100"
>
  Hover
</wr-btn>`,
    scrollable: `import { CdkScrollable } from '@angular/cdk/scrolling';

@Component({
  imports: [CdkScrollable, WrPopover],
  template: \`
    <div class="side-panel" cdkScrollable>
      <wr-btn [wrPopover]="info">Details</wr-btn>
    </div>
  \`,
})
export class PanelComponent {}`,
    exportAs: `<wr-btn [wrPopover]="card" #details="wrPopover">Details</wr-btn>

<!-- From another control use open() and close(), not toggle(). -->
<wr-btn [disabled]="details.isOpen()" (click)="details.open()">Open</wr-btn>
<wr-btn [disabled]="!details.isOpen()" (click)="details.close()">Close</wr-btn>`,
  };

  protected readonly api = API.WrPopover;
}
