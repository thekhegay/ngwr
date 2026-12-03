import { Component } from '@angular/core';

import { WrCopyValue } from 'ngwr/copy-value';

@Component({
  selector: 'ngwr-copy-value-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrCopyValue],
  template: `<wr-copy-value value="ORD-1042" />`,
})
export default class CopyValuePreview {}
