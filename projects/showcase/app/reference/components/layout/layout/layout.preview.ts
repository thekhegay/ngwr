import { Component } from '@angular/core';

import { WrLayout, WrLayoutContent, WrLayoutFooter, WrLayoutHeader, WrLayoutSider } from 'ngwr/layout';

@Component({
  selector: 'ngwr-layout-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrLayout, WrLayoutContent, WrLayoutFooter, WrLayoutHeader, WrLayoutSider],
  template: `
    <wr-layout class="ngwr-demo-frame ngwr-demo-frame--outlined ngwr-demo-frame--clip">
      <wr-layout-header>App bar</wr-layout-header>
      <wr-layout>
        <wr-layout-sider>Navigation</wr-layout-sider>
        <wr-layout-content>Main content</wr-layout-content>
      </wr-layout>
      <wr-layout-footer>Status</wr-layout-footer>
    </wr-layout>
  `,
  styles: `
    .ngwr-demo-frame {
      block-size: 12rem;
    }
  `,
})
export default class LayoutPreview {}
