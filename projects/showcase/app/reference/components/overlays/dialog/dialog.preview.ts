import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDialog } from 'ngwr/dialog';

@Component({
  selector: 'ngwr-dialog-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton],
  template: `<button wr-btn type="button" color="primary" (click)="confirm()">Open dialog</button>`,
})
export default class DialogPreview {
  private readonly dialog = inject(WrDialog);

  protected confirm(): void {
    void this.dialog.confirm({
      title: 'Delete this layer?',
      message: 'Its 12 markers go with it.',
      confirmLabel: 'Delete',
      intent: 'danger',
    });
  }
}
