import { Component, signal } from '@angular/core';

import { WrBurger } from 'ngwr/burger';

@Component({
  selector: 'ngwr-burger-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrBurger],
  template: `<wr-burger [(open)]="open" />`,
})
export default class BurgerPreview {
  protected readonly open = signal(false);
}
