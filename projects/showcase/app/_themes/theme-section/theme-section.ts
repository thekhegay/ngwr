import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrTypography } from 'ngwr/typography';
import { wrRandomId } from 'ngwr/utils';

/** A component shown in a section, with its docs page. */
export interface ThemePart {
  readonly title: string;
  readonly url: string;
}

/** One group of controls on a theme's page. `ThemePage` lays it out. */
@Component({
  selector: 'ngwr-theme-section',
  templateUrl: './theme-section.html',
  imports: [RouterLink, WrTypography],
  host: { class: 'ngwr-theme-section', role: 'region', '[attr.aria-labelledby]': 'id' },
})
export class ThemeSection {
  readonly title = input.required<string>();
  readonly note = input('');
  readonly parts = input<readonly ThemePart[]>([]);

  protected readonly id = wrRandomId('theme-section');
}
