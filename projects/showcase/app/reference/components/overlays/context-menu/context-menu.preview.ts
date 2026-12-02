import { Component } from '@angular/core';

import { Trash2 } from 'lucide';
import { WrButton } from 'ngwr/button';
import { WrContextMenu, WrContextMenuItem, WrContextMenuPanel } from 'ngwr/context-menu';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

@Component({
  selector: 'ngwr-context-menu-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrContextMenu, WrContextMenuItem, WrContextMenuPanel],
  providers: [provideWrIcons(wrLucideIcons({ trash: Trash2 }))],
  template: `
    <button wr-btn type="button" outlined [wrContextMenu]="menu">Right-click me</button>
    <wr-context-menu #menu>
      <wr-context-menu-item icon="copy">Copy</wr-context-menu-item>
      <wr-context-menu-item icon="trash">Delete</wr-context-menu-item>
    </wr-context-menu>
  `,
})
export default class ContextMenuPreview {}
