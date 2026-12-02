import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDialog, WrDialogFooter } from 'ngwr/dialog';

@Component({
  selector: 'ngwr-dialog-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrDialogFooter],
  template: `
    <!-- The panel confirm() mounts, as a picture: no dialog role, no heading. -->
    <div class="ngwr-demo-open wr-dialog-panel" inert aria-hidden="true">
      <div class="wr-dialog-confirm wr-dialog-confirm--danger">
        <p class="wr-dialog__title">
          <svg
            class="wr-dialog-confirm__icon wr-dialog-confirm__icon--danger"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path
              d="M2.586 16.726A2 2 0 0 1 2 15.312V8.688a2 2 0 0 1 .586-1.414l4.688-4.688A2 2 0 0 1 8.688 2h6.624a2 2 0 0 1 1.414.586l4.688 4.688A2 2 0 0 1 22 8.688v6.624a2 2 0 0 1-.586 1.414l-4.688 4.688a2 2 0 0 1-1.414.586H8.688a2 2 0 0 1-1.414-.586z"
            />
            <path d="M12 8v4" />
            <path d="M12 16h.01" />
          </svg>
          {{ question.title }}
        </p>
        <div class="wr-dialog__content">{{ question.message }}</div>
        <div wrDialogFooter>
          <button wr-btn type="button">Cancel</button>
          <button wr-btn type="button" color="danger">{{ question.confirmLabel }}</button>
        </div>
      </div>
    </div>
    <button wr-btn class="ngwr-demo-open-trigger" type="button" color="primary" (click)="confirm()">Open dialog</button>
  `,
})
export default class DialogPreview {
  private readonly dialog = inject(WrDialog);

  protected readonly question = {
    title: 'Delete this layer?',
    message: 'Its 12 markers go with it.',
    confirmLabel: 'Delete',
    intent: 'danger',
  } as const;

  protected confirm(): void {
    void this.dialog.confirm(this.question);
  }
}
