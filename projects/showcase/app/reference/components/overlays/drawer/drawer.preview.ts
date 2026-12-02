import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDrawer, WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle } from 'ngwr/drawer';

@Component({
  selector: 'ngwr-drawer-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrDrawer, WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle],
  template: `
    <!-- The open drawer as a picture: no dialog role, no heading. -->
    <div class="ngwr-demo-open ngwr-demo-stage" inert aria-hidden="true">
      <p class="ngwr-demo-stage__under">Page</p>
      <div class="ngwr-demo-stage__backdrop wr-drawer-backdrop"></div>
      <div class="ngwr-demo-stage__panel ngwr-demo-stage__panel--bare">
        <div class="wr-drawer__panel wr-drawer__panel--left wr-drawer__panel--closable">
          <button type="button" class="wr-drawer__close">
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
          <p class="wr-drawer__title">{{ title }}</p>
          <div wrDrawerContent>{{ content }}</div>
          <div wrDrawerFooter>
            <wr-btn>Cancel</wr-btn>
            <wr-btn color="primary">Save</wr-btn>
          </div>
        </div>
      </div>
    </div>
    <button wr-btn class="ngwr-demo-open-trigger" type="button" color="primary" (click)="open.set(true)">
      Open drawer
    </button>
    <wr-drawer position="left" width="22rem" [(open)]="open">
      <h2 wrDrawerTitle>{{ title }}</h2>
      <div wrDrawerContent>{{ content }}</div>
      <div wrDrawerFooter>
        <wr-btn wrDrawerClose>Cancel</wr-btn>
        <wr-btn color="primary" wrDrawerClose>Save</wr-btn>
      </div>
    </wr-drawer>
  `,
  styles: `
    :host {
      inline-size: min(100%, 30rem);
    }
  `,
})
export default class DrawerPreview {
  protected readonly open = signal(false);
  protected readonly title = 'Settings';
  protected readonly content = 'Escape or a backdrop click closes it.';
}
