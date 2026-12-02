import { Component } from '@angular/core';

import { Plus, Search, Settings } from 'lucide';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';
import { WrSpeedDial, type WrSpeedDialAction } from 'ngwr/speed-dial';

@Component({
  selector: 'ngwr-speed-dial-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrSpeedDial],
  providers: [provideWrIcons(wrLucideIcons({ add: Plus, search: Search, cog: Settings }))],
  template: `<wr-speed-dial direction="right" [actions]="actions" />`,
})
export default class SpeedDialPreview {
  protected readonly actions: readonly WrSpeedDialAction[] = [
    { id: 'new', label: 'New', icon: 'add' },
    { id: 'search', label: 'Search', icon: 'search' },
    { id: 'settings', label: 'Settings', icon: 'cog' },
  ];
}
