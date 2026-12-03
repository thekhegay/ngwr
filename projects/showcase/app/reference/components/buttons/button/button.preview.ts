import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';

@Component({
  selector: 'ngwr-button-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton],
  template: `
    <wr-btn>Default</wr-btn>
    <wr-btn color="primary">Primary</wr-btn>
    <wr-btn color="primary" outlined>Outlined</wr-btn>
  `,
})
export default class ButtonPreview {}
