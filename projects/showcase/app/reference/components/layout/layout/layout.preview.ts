import { Component } from '@angular/core';

import { WrLayout, WrLayoutContent, WrLayoutFooter, WrLayoutHeader, WrLayoutSider } from 'ngwr/layout';

@Component({
  selector: 'ngwr-layout-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrLayout, WrLayoutContent, WrLayoutFooter, WrLayoutHeader, WrLayoutSider],
  template: `
    <wr-layout class="ngwr-demo-frame ngwr-demo-frame--outlined ngwr-demo-frame--clip">
      <wr-layout-header role="presentation">App bar</wr-layout-header>
      <wr-layout>
        <wr-layout-sider role="presentation" width="9rem">
          <div class="nav">Navigation</div>
        </wr-layout-sider>
        <wr-layout-content role="presentation">Main content</wr-layout-content>
      </wr-layout>
      <wr-layout-footer role="presentation">Status</wr-layout-footer>
    </wr-layout>
  `,
  styles: `
    .ngwr-demo-frame {
      block-size: 12rem;
    }

    .nav {
      padding: var(--wr-space-xl);
    }
  `,
})
export default class LayoutPreview {}
