import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCard, WrCardFooter, WrCardHeader } from 'ngwr/card';

import CardPreview from './card.preview';

import {
  DocApiComponent,
  type DocApiRow,
  type DocCodeFile,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-card-page',
  templateUrl: './card.html',
  imports: [
    CardPreview,
    DocOverviewComponent,
    WrCard,
    WrCardHeader,
    WrCardFooter,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class CardPage {
  protected readonly loading = signal(false);

  protected reload(): void {
    this.loading.set(true);
    setTimeout(() => this.loading.set(false), 1200);
  }

  protected readonly snippets = {
    basic: `<wr-card>
  <wr-card-header>
    <h3>Settings</h3>
  </wr-card-header>
  <p>Manage account preferences and notification rules.</p>
  <wr-card-footer>
    <button wr-btn type="button">Cancel</button>
    <button wr-btn type="button" color="primary">Save</button>
  </wr-card-footer>
</wr-card>`,

    bare: `<wr-card>
  <p>Just a surface around content.</p>
</wr-card>`,

    variants: `<wr-card hoverable>Click me</wr-card>

<wr-card [bordered]="false">No border</wr-card>

<wr-card compact>Tighter paddings</wr-card>

<wr-card [loading]="reloading()">
  <p>Spinner overlay while data loads.</p>
</wr-card>`,
  };

  protected readonly bodyFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'html',
      code: `<wr-card bodyClass="usage">
  <strong>Storage</strong>
  <span>6.4 GB of 10 GB used</span>
  <button wr-btn type="button" size="sm">Manage</button>
</wr-card>`,
    },
    {
      label: 'styles.scss',
      language: 'scss',
      code: `// A global sheet: the card renders the body, so a component's own styles do not reach it
.usage {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: var(--wr-space-sm);
}`,
    },
  ];

  protected readonly api: readonly DocApiRow[] = [
    { name: 'bordered', description: '1px border around the surface.', type: 'boolean', default: 'true' },
    {
      name: 'hoverable',
      description: 'Lift and shadow on hover, pointer cursor.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'loading',
      description: 'Spinner over a dimmed body. Sets `aria-busy`.',
      type: 'boolean',
      default: 'false',
    },
    { name: 'compact', description: 'Half the padding.', type: 'boolean', default: 'false' },
    {
      name: 'bodyClass',
      description: 'Extra classes on `.wr-card__body`, the element around the content. A string or an array.',
      type: 'WrClassInput',
      default: 'null',
    },
    {
      name: '<wr-card-header>',
      description: 'Header slot (`.wr-card__header`).',
      type: 'component',
      default: '—',
    },
    {
      name: '<wr-card-footer>',
      description: 'Footer slot (`.wr-card__footer`).',
      type: 'component',
      default: '—',
    },
  ];
}
