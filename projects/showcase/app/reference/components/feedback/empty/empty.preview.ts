import { Component } from '@angular/core';

import { WrEmpty } from 'ngwr/empty';

@Component({
  selector: 'ngwr-empty-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrEmpty],
  template: `<wr-empty />`,
})
export default class EmptyPreview {}
