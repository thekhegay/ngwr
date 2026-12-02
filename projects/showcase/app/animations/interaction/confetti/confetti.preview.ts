import { Component, inject } from '@angular/core';

import { WrConfetti } from 'ngwr/animations/confetti';
import { WrButton } from 'ngwr/button';

@Component({
  selector: 'ngwr-confetti-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton],
  template: `<button wr-btn size="lg" type="button" (click)="burst($event)">Celebrate</button>`,
})
export default class ConfettiPreview {
  private readonly confetti = inject(WrConfetti);

  protected burst(event: Event): void {
    this.confetti.burst(event.currentTarget as Element, {});
  }
}
