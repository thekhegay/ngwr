import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPopconfirm } from 'ngwr/popconfirm';

@Component({
  selector: 'ngwr-popconfirm-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrPopconfirm],
  template: `<wr-btn color="danger" wrPopconfirm="Delete this item?" confirmText="Delete" confirmColor="danger"
    >Delete</wr-btn
  >`,
})
export default class PopconfirmPreview {}
