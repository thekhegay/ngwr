import { Component } from '@angular/core';

import { WrKbd } from 'ngwr/keyboard';

@Component({
  selector: 'ngwr-keyboard-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrKbd],
  template: `<wr-kbd>⌘</wr-kbd> + <wr-kbd>K</wr-kbd>`,
})
export default class KeyboardPreview {}
