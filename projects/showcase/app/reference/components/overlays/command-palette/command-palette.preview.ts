import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCommandPalette, type WrCommandItem } from 'ngwr/command-palette';
import { wrReadI18nText } from 'ngwr/i18n';

@Component({
  selector: 'ngwr-command-palette-preview',
  host: { class: 'ngwr-preview ngwr-preview--stack' },
  imports: [WrButton, WrCommandPalette],
  template: `
    <!-- The open panel as a picture: no dialog, combobox or listbox role. -->
    <div class="ngwr-demo-open wr-command-palette__panel" inert aria-hidden="true">
      <div class="wr-command-palette__search">
        <svg width="16" height="16" viewBox="0 0 16 16">
          <circle cx="7" cy="7" r="5" fill="none" stroke="currentColor" stroke-width="1.5" />
          <path d="M11 11 L14 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" />
        </svg>
        <input type="text" [placeholder]="placeholder()" />
        <kbd class="wr-command-palette__hint">{{ escHint() }}</kbd>
      </div>
      <div class="wr-command-palette__body">
        @for (group of groups; track group.title) {
          <div class="wr-command-palette__group">
            <div class="wr-command-palette__group-title">{{ group.title }}</div>
            @for (item of group.items; track item.id) {
              <div class="wr-command-palette__option" [class.wr-command-palette__option--active]="item === items[0]">
                <span class="wr-command-palette__option-icon"></span>
                <div class="wr-command-palette__option-body">
                  <div class="wr-command-palette__option-label">{{ item.label }}</div>
                </div>
              </div>
            }
          </div>
        }
      </div>
    </div>
    <button wr-btn class="ngwr-demo-open-trigger" type="button" color="primary" (click)="open.set(true)">
      Open palette
    </button>
    <!-- No hotkey: the preview can sit on a page that binds its own. -->
    <wr-command-palette [items]="items" [trigger]="null" [(open)]="open" />
  `,
  styles: `
    .wr-command-palette__panel {
      inline-size: 26rem;
    }
  `,
})
export default class CommandPalettePreview {
  protected readonly open = signal(false);
  protected readonly placeholder = wrReadI18nText('commandPalette.placeholder', 'Type a command or search…');
  protected readonly escHint = wrReadI18nText('commandPalette.escHint', 'esc');

  protected readonly groups: readonly { readonly title: string; readonly items: readonly WrCommandItem[] }[] = [
    {
      title: 'Theme',
      items: [
        { id: 'theme.light', label: 'Switch to light theme', group: 'Theme' },
        { id: 'theme.dark', label: 'Switch to dark theme', group: 'Theme' },
      ],
    },
    { title: 'Docs', items: [{ id: 'docs.search', label: 'Search the docs', group: 'Docs' }] },
  ];
  protected readonly items = this.groups.flatMap(group => group.items);
}
