import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDrawer, WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle } from 'ngwr/drawer';

@Component({
  selector: 'ngwr-drawer-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrDrawer, WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle],
  template: `
    <button wr-btn type="button" color="primary" (click)="open.set(true)">Open drawer</button>
    <wr-drawer width="22rem" [(open)]="open">
      <h2 wrDrawerTitle>Settings</h2>
      <div wrDrawerContent>Escape or a backdrop click closes it.</div>
      <div wrDrawerFooter>
        <wr-btn wrDrawerClose>Cancel</wr-btn>
        <wr-btn color="primary" wrDrawerClose>Save</wr-btn>
      </div>
    </wr-drawer>
  `,
})
export default class DrawerPreview {
  protected readonly open = signal(false);
}
