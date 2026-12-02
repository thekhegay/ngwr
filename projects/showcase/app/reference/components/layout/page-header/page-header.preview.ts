import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPageHeader } from 'ngwr/page-header';

@Component({
  selector: 'ngwr-page-header-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrButton, WrPageHeader],
  template: `
    <wr-page-header title="Settings" subtitle="Manage your workspace">
      <div wrPageHeaderActions>
        <wr-btn>Invite</wr-btn>
        <wr-btn color="primary">Save</wr-btn>
      </div>
    </wr-page-header>
  `,
})
export default class PageHeaderPreview {}
