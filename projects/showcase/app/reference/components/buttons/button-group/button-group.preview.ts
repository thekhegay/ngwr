import { Component } from '@angular/core';

import { WrButton, WrButtonGroup } from 'ngwr/button';

@Component({
  selector: 'ngwr-button-group-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrButtonGroup],
  template: `
    <wr-btn-group>
      <button type="button" wr-btn>Day</button>
      <button type="button" wr-btn>Week</button>
      <button type="button" wr-btn>Month</button>
    </wr-btn-group>
  `,
})
export default class ButtonGroupPreview {}
