import { Component, inject } from '@angular/core';

import { WrTheme, type WrThemeName } from 'ngwr/theme';

import { ThemeSwitch } from '../theme-switch';

import { SITE_THEMES } from '#core/constants/themes';

/** The site's themes as cards. Picking one puts it on the whole site. */
@Component({
  selector: 'ngwr-theme-picker',
  templateUrl: './theme-picker.html',
  styleUrl: './theme-picker.scss',
})
export class ThemePicker {
  private readonly switch = inject(ThemeSwitch);
  protected readonly theme = inject(WrTheme);

  protected readonly options = SITE_THEMES;

  protected pick(name: WrThemeName | null, event: Event): void {
    void this.switch.to(name, (event.target as HTMLElement).closest('label'));
  }
}
