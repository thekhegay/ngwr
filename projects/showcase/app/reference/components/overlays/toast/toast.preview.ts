import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrToast } from 'ngwr/toast';

@Component({
  selector: 'ngwr-toast-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton],
  template: `
    <!-- One toast as a picture: no status role, no live region, no timer. -->
    <div class="ngwr-demo-open wr-toast wr-toast--success wr-toast--untitled" inert aria-hidden="true">
      <svg
        class="wr-toast__icon wr-icon__svg"
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      >
        <path d="M21.801 10A10 10 0 1 1 17 3.335" />
        <path d="m9 11 3 3L22 4" />
      </svg>
      <div class="wr-toast__body">
        <p class="wr-toast__message">{{ message }}</p>
      </div>
      <div class="wr-toast__actions">
        <button type="button" class="wr-toast__action wr-toast__action--close">
          <svg
            class="wr-icon__svg"
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            stroke-width="2"
            stroke-linecap="round"
            stroke-linejoin="round"
          >
            <path d="M18 6 6 18" />
            <path d="m6 6 12 12" />
          </svg>
        </button>
      </div>
    </div>
    <button wr-btn class="ngwr-demo-open-trigger" type="button" color="success" (click)="notify()">Show toast</button>
  `,
  styles: `
    .wr-toast {
      inline-size: 20rem;
    }
  `,
})
export default class ToastPreview {
  private readonly toast = inject(WrToast);

  protected readonly message = 'Changes saved';

  protected notify(): void {
    this.toast.success(this.message);
  }
}
