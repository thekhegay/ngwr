import { Component } from '@angular/core';

import { Bell, Heart, Plus, Trash } from 'lucide';
import { provideWrIcons, wrLucideIcons, WrIcon } from 'ngwr/icon';

@Component({
  selector: 'ngwr-icon-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrIcon],
  providers: [provideWrIcons(wrLucideIcons({ plus: Plus, trash: Trash, bell: Bell, heart: Heart }))],
  template: `
    <wr-icon name="plus" />
    <wr-icon name="trash" />
    <wr-icon name="bell" />
    <wr-icon name="heart" />
  `,
  styles: `
    :host {
      gap: var(--wr-space-lg);
      font-size: 1.5rem;
    }
  `,
})
export default class IconPreview {}
