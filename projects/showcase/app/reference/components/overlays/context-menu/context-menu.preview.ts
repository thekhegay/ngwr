import { Component } from '@angular/core';

import { Trash2 } from 'lucide';
import { WrButton } from 'ngwr/button';
import { WrContextMenu, WrContextMenuItem, WrContextMenuPanel } from 'ngwr/context-menu';
import { provideWrIcons, wrLucideIcons, type WrIconName } from 'ngwr/icon';

@Component({
  selector: 'ngwr-context-menu-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrContextMenu, WrContextMenuItem, WrContextMenuPanel],
  providers: [provideWrIcons(wrLucideIcons({ trash: Trash2 }))],
  template: `
    <button wr-btn type="button" outlined [wrContextMenu]="menu">Right-click me</button>
    <wr-context-menu #menu>
      @for (item of items; track item.label) {
        <wr-context-menu-item [icon]="item.icon">{{ item.label }}</wr-context-menu-item>
      }
    </wr-context-menu>
    <!-- The open menu as a picture: the real rows in a box with no menu role. -->
    <div class="ngwr-demo-open wr-context-menu" inert aria-hidden="true">
      @for (item of items; track item.label) {
        <wr-context-menu-item [icon]="item.icon">{{ item.label }}</wr-context-menu-item>
      }
    </div>
  `,
  styles: `
    :host {
      align-items: flex-start;
    }
  `,
})
export default class ContextMenuPreview {
  protected readonly items: readonly { readonly icon: WrIconName; readonly label: string }[] = [
    { icon: 'copy', label: 'Copy' },
    { icon: 'trash', label: 'Delete' },
  ];
}
