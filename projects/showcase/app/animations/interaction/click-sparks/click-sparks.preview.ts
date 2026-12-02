import { Component } from '@angular/core';

import { WrClickSparks } from 'ngwr/animations/click-sparks';
import { WrButton } from 'ngwr/button';

@Component({
  selector: 'ngwr-click-sparks-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrClickSparks],
  template: `<button wr-btn outlined size="lg" type="button" wrClickSparks>Click me</button>`,
})
export default class ClickSparksPreview {}
