import { Component } from '@angular/core';

import { WrBackTop } from 'ngwr/back-top';

import BackTopPreview from './back-top.preview';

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
  selector: 'ngwr-back-top-page',
  templateUrl: './back-top.html',
  imports: [
    BackTopPreview,
    DocOverviewComponent,
    WrBackTop,
    DocPageComponent,
    DocSectionComponent,
    DocCodeComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class BackTopPageComponent {
  protected readonly snippet = `<wr-back-top visibilityThreshold="400" [offset]="80" />`;

  protected readonly customIcon = `<!-- Register the icon with provideWrIcons(). -->
<wr-back-top>
  <wr-icon name="arrow-up" />
</wr-back-top>`;

  protected readonly api = API.WrBackTop;
}
