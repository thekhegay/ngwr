import { Component, signal } from '@angular/core';

import { WrTab, WrTabs } from 'ngwr/tabs';

@Component({
  selector: 'ngwr-tabs-preview',
  host: { class: 'ngwr-preview ngwr-preview--panel' },
  imports: [WrTab, WrTabs],
  template: `
    <wr-tabs [(active)]="active">
      <wr-tab key="overview" title="Overview">Usage this month, and what changed since the last one.</wr-tab>
      <wr-tab key="members" title="Members">Four people have access to this workspace.</wr-tab>
      <wr-tab key="billing" title="Billing">The next invoice is due on the first of the month.</wr-tab>
    </wr-tabs>
  `,
})
export default class TabsPreview {
  protected readonly active = signal('overview');
}
