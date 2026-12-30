import { Component } from '@angular/core';

import { FileText, Settings, Trash2 } from 'lucide';
import { WrContextMenu, WrContextMenuDivider, WrContextMenuItem, WrContextMenuPanel } from 'ngwr/context-menu';
import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';
import { WrKbd } from 'ngwr/keyboard';

import ContextMenuPreview from './context-menu.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-context-menu-page',
  templateUrl: './context-menu.html',
  styleUrl: './context-menu.scss',
  imports: [
    ContextMenuPreview,
    DocOverviewComponent,
    WrKbd,
    WrContextMenu,
    WrContextMenuPanel,
    WrContextMenuItem,
    WrContextMenuDivider,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
  providers: [provideWrIcons(wrLucideIcons({ document: FileText, trash: Trash2, cog: Settings }))],
})
export default class ContextMenuPageComponent {
  protected last = '';

  protected pick(action: string): void {
    this.last = action;
  }

  protected readonly snippets = {
    basic: `<div [wrContextMenu]="menu" tabindex="0">Right-click me</div>

<wr-context-menu #menu>
  <wr-context-menu-item icon="copy" (click)="copy()">Copy</wr-context-menu-item>
  <wr-context-menu-item icon="document" (click)="paste()">Paste</wr-context-menu-item>
  <wr-context-menu-item icon="trash" (click)="remove()">Delete</wr-context-menu-item>
</wr-context-menu>`,

    disabled: `<tr [wrContextMenu]="menu" [wrContextMenuDisabled]="row.readonly" tabindex="0">…</tr>

<wr-context-menu #menu>
  <wr-context-menu-item icon="copy" (click)="copy()">Copy</wr-context-menu-item>
  <wr-context-menu-item icon="trash" (click)="remove()">Delete</wr-context-menu-item>
</wr-context-menu>`,

    divider: `<wr-context-menu #menu>
  <wr-context-menu-item icon="copy" (click)="copy()">Copy</wr-context-menu-item>
  <wr-context-menu-item icon="document" (click)="paste()">Paste</wr-context-menu-item>
  <wr-context-menu-item icon="cog" (click)="settings()">Settings</wr-context-menu-item>

  <wr-context-menu-divider />

  <wr-context-menu-item icon="trash" (click)="remove()">Delete</wr-context-menu-item>
</wr-context-menu>`,

    submenu: `<div [wrContextMenu]="rootMenu" tabindex="0">Right-click me</div>

<wr-context-menu #rootMenu>
  <wr-context-menu-item icon="copy" (click)="copy()">Copy</wr-context-menu-item>
  <wr-context-menu-item icon="document" (click)="paste()">Paste</wr-context-menu-item>
  <wr-context-menu-divider />
  <wr-context-menu-item icon="cog" [submenu]="shareMenu">Share</wr-context-menu-item>
  <wr-context-menu-divider />
  <wr-context-menu-item icon="trash" (click)="remove()">Delete</wr-context-menu-item>
</wr-context-menu>

<wr-context-menu #shareMenu>
  <wr-context-menu-item (click)="copyLink()">Copy link</wr-context-menu-item>
  <wr-context-menu-item (click)="emailLink()">Email…</wr-context-menu-item>
  <wr-context-menu-divider />
  <wr-context-menu-item [submenu]="exportMenu">Export as…</wr-context-menu-item>
</wr-context-menu>

<wr-context-menu #exportMenu>
  <wr-context-menu-item (click)="exportPdf()">PDF</wr-context-menu-item>
  <wr-context-menu-item (click)="exportPng()">PNG</wr-context-menu-item>
  <wr-context-menu-item (click)="exportSvg()">SVG</wr-context-menu-item>
</wr-context-menu>`,

    custom: `<wr-context-menu #menu>
  <div class="my-header">
    <span class="my-header__title">readme.md</span>
    <span class="my-header__sub">2 KB · modified just now</span>
  </div>
  <wr-context-menu-divider />

  <wr-context-menu-item icon="copy" (click)="copy()">
    Copy
    <wr-kbd wrContextMenuItemEnd size="sm">⌘C</wr-kbd>
  </wr-context-menu-item>
  <wr-context-menu-item icon="document" (click)="paste()">
    Paste
    <wr-kbd wrContextMenuItemEnd size="sm">⌘V</wr-kbd>
  </wr-context-menu-item>
</wr-context-menu>`,
    exportAs: `<div [wrContextMenu]="menu" tabindex="0" #area="wrContextMenuTrigger">Right-click me</div>
<wr-context-menu #menu>
  <wr-context-menu-item>Copy</wr-context-menu-item>
</wr-context-menu>

<!-- Anywhere else in the same template -->
<wr-btn (click)="area.close()">Dismiss the menu</wr-btn>`,
  };

  protected readonly directiveApi: readonly DocApiRow[] = [
    {
      name: '[wrContextMenu]',
      type: 'WrContextMenuPanel',
      default: '—',
      description: 'Menu to open on right-click. Required.',
    },
    {
      name: 'wrContextMenuAutoFocus',
      type: 'boolean',
      default: 'false',
      description: 'Focus the first item when the menu opens. Off, focus stays where it was and ArrowDown walks in.',
    },
    {
      name: 'wrContextMenuDisabled',
      type: 'boolean',
      default: 'false',
      description: 'Leave the right-click to the browser and open nothing. Closes an open menu.',
    },
  ];

  protected readonly panelApi: readonly DocApiRow[] = [
    {
      name: 'panelClass',
      description: 'Extra class(es) on the menu box. Each submenu takes its own.',
      type: 'WrClassInput',
      default: 'null',
    },
  ];

  protected readonly itemApi: readonly DocApiRow[] = [
    {
      name: 'icon',
      type: 'WrIconName | null',
      default: 'null',
      description: 'Optional leading icon.',
    },
    {
      name: 'disabled',
      type: 'boolean',
      default: 'false',
      description: 'Suppress click + keyboard activation.',
    },
    {
      name: 'submenu',
      type: 'WrContextMenuPanel | null',
      default: 'null',
      description: 'Nested menu. Opens on hover or the arrow key toward it.',
    },
    {
      name: '[wrContextMenuItemEnd]',
      type: 'slot',
      default: '—',
      description: 'A shortcut or a count, at the far edge of the row.',
    },
  ];
}
