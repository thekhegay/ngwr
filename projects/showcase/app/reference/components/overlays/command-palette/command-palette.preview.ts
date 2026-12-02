import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCommandPalette, type WrCommandItem } from 'ngwr/command-palette';

@Component({
  selector: 'ngwr-command-palette-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrButton, WrCommandPalette],
  template: `
    <button wr-btn type="button" color="primary" (click)="open.set(true)">Open palette</button>
    <!-- No hotkey: the preview can sit on a page that binds its own. -->
    <wr-command-palette [items]="items" [trigger]="null" [(open)]="open" />
  `,
})
export default class CommandPalettePreview {
  protected readonly open = signal(false);
  protected readonly items: readonly WrCommandItem[] = [
    { id: 'theme.light', label: 'Switch to light theme', group: 'Theme' },
    { id: 'theme.dark', label: 'Switch to dark theme', group: 'Theme' },
    { id: 'docs.search', label: 'Search the docs', group: 'Docs' },
  ];
}
