import { Component } from '@angular/core';

import { WrAnchor, type WrAnchorLink } from 'ngwr/anchor';

import AnchorPreview from './anchor.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-anchor-page',
  templateUrl: './anchor.html',
  imports: [
    AnchorPreview,
    DocOverviewComponent,
    WrAnchor,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class AnchorPageComponent {
  protected readonly links: readonly WrAnchorLink[] = [
    { id: 'anchor-intro', label: 'Introduction' },
    {
      id: 'anchor-usage',
      label: 'Usage',
      children: [
        { id: 'anchor-basic', label: 'Basic' },
        { id: 'anchor-advanced', label: 'Advanced' },
      ],
    },
    { id: 'anchor-api', label: 'API' },
  ];

  protected readonly snippet = `<wr-anchor [links]="links" [offset]="80" />`;

  protected readonly paneLinks: readonly WrAnchorLink[] = [
    { id: 'anchor-pane-overview', label: 'Overview' },
    { id: 'anchor-pane-install', label: 'Install' },
    { id: 'anchor-pane-usage', label: 'Usage' },
    { id: 'anchor-pane-faq', label: 'FAQ' },
  ];

  protected readonly containerSnippet = `<wr-anchor [links]="links" [container]="pane" />

<div #pane style="overflow: auto; height: 20rem">
  <h3 id="overview">Overview</h3>
  …
</div>`;

  protected readonly typeSnippet = `interface WrAnchorLink {
  id: string;
  label: string;
  children?: readonly WrAnchorLink[];
}`;

  protected readonly api = API.WrAnchor;

  protected readonly typeRows: readonly DocApiRow[] = [
    { name: 'WrAnchorLink', description: 'One entry in the rail.', type: 'interface' },
    { name: 'id', description: 'Target element id (without #).', type: 'string', required: true, sub: true },
    { name: 'label', description: 'Visible text.', type: 'string', required: true, sub: true },
    { name: 'children', description: 'One level of nested links.', type: 'readonly WrAnchorLink[]', sub: true },
  ];
}
