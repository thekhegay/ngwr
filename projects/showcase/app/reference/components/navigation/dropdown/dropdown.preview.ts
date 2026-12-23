import { Component } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';
import type { WrIconName } from 'ngwr/icon';

@Component({
  selector: 'ngwr-dropdown-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrDropdown, WrDropdownItem, WrDropdownMenu],
  template: `
    <button type="button" wr-btn color="primary" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      @for (item of items; track item.label) {
        <wr-dropdown-item [icon]="item.icon">{{ item.label }}</wr-dropdown-item>
      }
    </wr-dropdown-menu>
    <!-- The open menu as a picture: the real rows in a pane and a box with no menu role. -->
    <div
      class="ngwr-demo-open wr-dropdown-overlay wr-dropdown-overlay--bottom-start wr-dropdown-overlay--arrow"
      inert
      aria-hidden="true"
    >
      <div class="wr-dropdown-menu">
        @for (item of items; track item.label) {
          <wr-dropdown-item [icon]="item.icon">{{ item.label }}</wr-dropdown-item>
        }
      </div>
    </div>
  `,
  styles: `
    /* The pane keeps its own gap to the trigger. */
    :host {
      align-items: flex-start;
      gap: 0;
    }
  `,
})
export default class DropdownPreview {
  protected readonly items: readonly { readonly icon: WrIconName; readonly label: string }[] = [
    { icon: 'copy', label: 'Copy' },
    { icon: 'download', label: 'Download' },
    { icon: 'trash', label: 'Delete' },
  ];
}
