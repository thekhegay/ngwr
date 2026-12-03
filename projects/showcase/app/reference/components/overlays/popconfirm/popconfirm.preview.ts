import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPopconfirm, WrPopconfirmPanel } from 'ngwr/popconfirm';

@Component({
  selector: 'ngwr-popconfirm-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrPopconfirm, WrPopconfirmPanel],
  template: `
    <!-- The open bubble as a picture: the real panel in a pane with no dialog role. -->
    <div class="ngwr-demo-open wr-popconfirm-overlay wr-popconfirm-overlay--top" inert aria-hidden="true">
      <wr-popconfirm confirmColor="danger" [message]="message" [confirmText]="confirmText" />
    </div>
    <wr-btn color="danger" confirmColor="danger" [wrPopconfirm]="message" [confirmText]="confirmText">Delete</wr-btn>
  `,
})
export default class PopconfirmPreview {
  protected readonly message = 'Delete this item?';
  protected readonly confirmText = 'Delete';
}
