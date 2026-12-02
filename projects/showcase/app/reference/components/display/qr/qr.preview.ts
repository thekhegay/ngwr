import { Component } from '@angular/core';

import { WrQr } from 'ngwr/qr';

@Component({
  selector: 'ngwr-qr-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrQr],
  template: `<wr-qr value="https://ngwr.dev" />`,
})
export default class QrPreview {}
