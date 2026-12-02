import { Component } from '@angular/core';

import { Download, Trash2 } from 'lucide';
import { WrButton } from 'ngwr/button';
import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

@Component({
  selector: 'ngwr-dropdown-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrDropdown, WrDropdownItem, WrDropdownMenu],
  providers: [provideWrIcons(wrLucideIcons({ download: Download, trash: Trash2 }))],
  template: `
    <button type="button" wr-btn color="primary" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item icon="copy">Copy</wr-dropdown-item>
      <wr-dropdown-item icon="download">Download</wr-dropdown-item>
      <wr-dropdown-item icon="trash">Delete</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
export default class DropdownPreview {}
