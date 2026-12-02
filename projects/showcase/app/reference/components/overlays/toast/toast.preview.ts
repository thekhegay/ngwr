import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrToast } from 'ngwr/toast';

@Component({
  selector: 'ngwr-toast-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton],
  template: `<button wr-btn type="button" color="success" (click)="notify()">Show toast</button>`,
})
export default class ToastPreview {
  private readonly toast = inject(WrToast);

  protected notify(): void {
    this.toast.success('Changes saved');
  }
}
