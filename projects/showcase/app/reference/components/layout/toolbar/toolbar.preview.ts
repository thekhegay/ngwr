import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrToolbar } from 'ngwr/toolbar';

@Component({
  selector: 'ngwr-toolbar-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrButton, WrToolbar],
  template: `
    <wr-toolbar>
      <div wrToolbarStart><strong>Items</strong></div>
      <div wrToolbarCenter>
        <wr-btn>Grid</wr-btn>
        <wr-btn>List</wr-btn>
      </div>
      <div wrToolbarEnd><wr-btn color="primary">New</wr-btn></div>
    </wr-toolbar>
  `,
})
export default class ToolbarPreview {}
