import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrResult, WrResult403, WrResult404, WrResult500 } from 'ngwr/result';

import ResultPreview from './result.preview';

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
  selector: 'ngwr-result-page',
  templateUrl: './result.html',
  styleUrl: './result.scss',
  imports: [
    ResultPreview,
    DocOverviewComponent,
    WrButton,
    WrResult,
    WrResult404,
    WrResult403,
    WrResult500,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class ResultPageComponent {
  protected readonly types = `<wr-result type="success" title="Submitted" />
<wr-result type="warning" title="Heads up" />
<wr-result type="danger" title="Failed" />
<wr-result type="info" title="In review" />
<wr-result type="empty" title="No projects" />`;

  protected readonly snippet = `<wr-result type="success" title="Submitted!" description="We'll be in touch.">
  <button wr-btn type="button" color="primary" wrResultExtra>Continue</button>
</wr-result>`;

  protected readonly presets = `<wr-result-404 />
<wr-result-403 />
<wr-result-500 />

<!-- Custom copy: -->
<wr-result-404 title="Lost?" description="That URL didn't lead anywhere." />`;

  protected readonly api = API.WrResult;
}
