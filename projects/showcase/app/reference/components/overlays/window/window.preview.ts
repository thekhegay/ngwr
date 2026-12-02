import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrWindowManager } from 'ngwr/window';

import WindowDemoBodyComponent from './window-demo-body';

@Component({
  selector: 'ngwr-window-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton],
  template: `
    <!-- An open window as a picture, in the Windows chrome: no dialog role, no live region. -->
    <div class="ngwr-demo-open ngwr-demo-stage" inert aria-hidden="true">
      <p class="ngwr-demo-stage__under">Desktop</p>
      <div
        class="ngwr-demo-stage__float wr-window wr-window--normal wr-window--os-windows wr-window--chrome-md wr-window--active"
      >
        <div class="wr-window__chrome">
          <div class="wr-window__title">{{ title }}</div>
          <div class="wr-window__chrome-actions">
            <button type="button" class="wr-window__chrome-action wr-window__chrome-action--minimize">
              <svg class="wr-window__chrome-action-glyph" width="10" height="10" viewBox="0 0 10 10">
                <path d="M0 4.5h10" fill="none" stroke="currentColor" />
              </svg>
            </button>
            <button type="button" class="wr-window__chrome-action wr-window__chrome-action--maximize">
              <svg class="wr-window__chrome-action-glyph" width="10" height="10" viewBox="0 0 10 10">
                <rect x=".5" y=".5" width="9" height="9" rx="1" fill="none" stroke="currentColor" />
              </svg>
            </button>
            <button type="button" class="wr-window__chrome-action wr-window__chrome-action--close">
              <svg class="wr-window__chrome-action-glyph" width="10" height="10" viewBox="0 0 10 10">
                <path d="M.5.5l9 9m0-9l-9 9" fill="none" stroke="currentColor" />
              </svg>
            </button>
          </div>
        </div>
        <div class="wr-window__body">{{ message }}</div>
      </div>
    </div>
    <button wr-btn class="ngwr-demo-open-trigger" type="button" color="primary" (click)="open()">Open window</button>
  `,
  styles: `
    :host {
      inline-size: min(100%, 30rem);
    }
  `,
})
export default class WindowPreview {
  private readonly windows = inject(WrWindowManager);

  protected readonly title = 'Notes';
  protected readonly message = 'Drag the title bar, or resize from any edge.';

  protected open(): void {
    this.windows.open(WindowDemoBodyComponent, {
      title: this.title,
      size: 'md',
      data: { message: this.message },
    });
  }
}
