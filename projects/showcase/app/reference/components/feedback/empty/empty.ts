import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrEmpty } from 'ngwr/empty';

import EmptyPreview from './empty.preview';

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
  selector: 'ngwr-empty-page',
  templateUrl: './empty.html',
  imports: [
    EmptyPreview,
    DocOverviewComponent,
    WrEmpty,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class EmptyPageComponent {
  protected readonly snippets = {
    basic: `<wr-empty />`,
    noIcon: `<wr-empty [icon]="false" title="No results">Try a different query.</wr-empty>`,
    custom: `<wr-empty iconName="search" title="No results">
  Try a different query or clear filters.
  <ng-container wrEmptyActions>
    <wr-btn (click)="reset()">Reset filters</wr-btn>
  </ng-container>
</wr-empty>`,
  };

  protected readonly api = API.WrEmpty;
}
