import { Component } from '@angular/core';

import { WrInput } from 'ngwr/input';

@Component({
  selector: 'ngwr-input-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrInput],
  template: `<input wrInput aria-label="Full name" placeholder="Ada Lovelace" />`,
})
export default class InputPreview {}
