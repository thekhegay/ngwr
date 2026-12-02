import { DOCUMENT } from '@angular/common';
import { Component, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrCard, WrCardHeader } from 'ngwr/card';
import { WrLayout, WrLayoutContent, WrLayoutFooter, WrLayoutHeader, WrLayoutSider } from 'ngwr/layout';

import LayoutPreview from './layout.preview';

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
  selector: 'ngwr-layout-page',
  templateUrl: './layout.html',
  imports: [
    LayoutPreview,
    DocOverviewComponent,
    WrButton,
    WrCard,
    WrCardHeader,
    WrLayout,
    WrLayoutHeader,
    WrLayoutSider,
    WrLayoutContent,
    WrLayoutFooter,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class LayoutPageComponent {
  private readonly document = inject(DOCUMENT);

  protected readonly collapsed = signal(false);

  protected print(): void {
    this.document.defaultView?.print();
  }

  protected toggleSider(): void {
    this.collapsed.update(v => !v);
  }

  protected readonly snippets = {
    basic: `<wr-layout>
  <wr-layout-header>App bar</wr-layout-header>
  <wr-layout-content>Main</wr-layout-content>
  <wr-layout-footer>© 2026</wr-layout-footer>
</wr-layout>`,

    withSider: `<wr-layout>
  <wr-layout-header>App bar</wr-layout-header>
  <wr-layout>
    <wr-layout-sider [(collapsed)]="collapsed">Sidebar</wr-layout-sider>
    <wr-layout-content>Main</wr-layout-content>
  </wr-layout>
</wr-layout>`,

    padding: `wr-layout-content {
  --wr-layout-content-padding: var(--wr-space-md);
}`,

    print: `<wr-card>
  <wr-card-header>
    <div class="wr-no-print">
      <button wr-btn type="button" color="primary" (click)="print()">Print this page</button>
    </div>
  </wr-card-header>
  <p>Q3 report.</p>
  <p class="wr-print-only">Printed from ngwr.dev</p>
</wr-card>`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: '<wr-layout>',
      description: 'A column; a row when a `<wr-layout-sider>` is a direct child.',
      type: 'component',
      default: '—',
    },
    {
      name: '<wr-layout-header>',
      description: 'Top bar (`role="banner"`). Doesn\'t grow.',
      type: 'component',
      default: '—',
    },
    {
      name: '<wr-layout-sider>',
      description: 'Collapsible side panel. `toggle()` flips the collapsed state.',
      type: 'component',
      default: '—',
    },
    {
      name: '[(collapsed)]',
      description: 'Two-way bindable collapsed state.',
      type: 'boolean',
      default: 'false',
      sub: true,
    },
    {
      name: 'width',
      description: 'Width when expanded. Any CSS length.',
      type: 'string',
      default: "'16rem'",
      sub: true,
    },
    {
      name: 'collapsedWidth',
      description: 'Width when collapsed. Any CSS length; `0` fully hides it.',
      type: 'string',
      default: "'4rem'",
      sub: true,
    },
    {
      name: 'reverse',
      description: 'Place the sider on the right edge instead of the left.',
      type: 'boolean',
      default: 'false',
      sub: true,
    },
    {
      name: '(collapsedChanged)',
      description: 'Emits whenever `collapsed` changes, alongside the two-way binding.',
      type: 'boolean',
      default: '—',
      sub: true,
    },
    {
      name: '<wr-layout-content>',
      description: 'Main area (`role="main"`). Flex-grows to fill.',
      type: 'component',
      default: '—',
    },
    {
      name: '<wr-layout-footer>',
      description: 'Bottom bar (`role="contentinfo"`). Doesn\'t grow.',
      type: 'component',
      default: '—',
    },
  ];
}
