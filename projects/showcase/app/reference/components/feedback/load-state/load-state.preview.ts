import { Component } from '@angular/core';

import { WrLoadState } from 'ngwr/load-state';

@Component({
  selector: 'ngwr-load-state-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrLoadState],
  template: `<wr-load-state status="error" />`,
})
export default class LoadStatePreview {}
