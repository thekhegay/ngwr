import { Component } from '@angular/core';

import { Plus, Search, Settings } from 'lucide';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrSpeedDial, type WrSpeedDialAction } from 'ngwr/speed-dial';

@Component({
  selector: 'ngwr-speed-dial-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrSpeedDial],
  providers: [provideWrIcons(wrLucideIcons({ add: Plus, search: Search, cog: Settings }))],
  template: `<wr-speed-dial direction="right" [actions]="actions" [open]="true" />`,
  styles: `
    /* Room for the three open actions, which leave the flow: three steps and one action wide. */
    wr-speed-dial {
      /* rtl-ok: direction="right" is physical */
      margin-right: calc(
        3 * (var(--wr-speed-dial-action-size) + var(--wr-speed-dial-gap)) + var(--wr-speed-dial-action-size)
      );
    }
  `,
})
export default class SpeedDialPreview {
  protected readonly actions: readonly WrSpeedDialAction[] = [
    { id: 'new', label: 'New', icon: 'add' },
    { id: 'search', label: 'Search', icon: 'search' },
    { id: 'settings', label: 'Settings', icon: 'cog' },
  ];
}
