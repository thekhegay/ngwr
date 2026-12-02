import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrWindowManager } from 'ngwr/window';

import WindowDemoBodyComponent from './window-demo-body';

@Component({
  selector: 'ngwr-window-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton],
  template: `<button wr-btn type="button" color="primary" (click)="open()">Open window</button>`,
})
export default class WindowPreview {
  private readonly windows = inject(WrWindowManager);

  protected open(): void {
    this.windows.open(WindowDemoBodyComponent, {
      title: 'Notes',
      size: 'md',
      data: { message: 'Drag the title bar, or resize from any edge.' },
    });
  }
}
