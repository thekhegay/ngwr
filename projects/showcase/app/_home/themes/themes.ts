import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrBlurReveal } from 'ngwr/animations/blur-reveal';
import { WrDecode } from 'ngwr/animations/decode';
import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrTypography } from 'ngwr/typography';

import { Receiver } from '../../_themes/receiver/receiver';
import { ThemePicker } from '../../_themes/theme-picker/theme-picker';

import { ROUTES, wrPath } from '#routes';

/** The home page's themes section: the picker over a radio that shows what each theme does. */
@Component({
  selector: 'ngwr-home-themes',
  templateUrl: './themes.html',
  styleUrl: './themes.scss',
  imports: [RouterLink, WrBlurReveal, WrButton, WrDecode, WrTag, WrTypography, Receiver, ThemePicker],
})
export class HomeThemes {
  protected readonly page = wrPath(ROUTES.themes);
  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.overview);
}
