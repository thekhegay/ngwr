import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';

import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrTheme, type WrThemeName } from 'ngwr/theme';
import { WrTypography } from 'ngwr/typography';

import { Footer } from '../_layout/footer/footer';

import { BeckstonCover } from './beckston/cover/cover';
import { BrockingerCover } from './brockinger/cover/cover';
import { ChaudringCover } from './chaudring/cover/cover';
import { DanneburnCover } from './danneburn/cover/cover';
import { DreybassCover } from './dreybass/cover/cover';
import { HerkinsCover } from './herkins/cover/cover';
import { HowlivanCover } from './howlivan/cover/cover';
import { ImhofCover } from './imhof/cover/cover';
import { KareCover } from './kare/cover/cover';
import { OxendrupCover } from './oxendrup/cover/cover';
import { RamsiveCover } from './ramsive/cover/cover';
import { RatzlaffCover } from './ratzlaff/cover/cover';
import { RodkovskyCover } from './rodkovsky/cover/cover';
import { TanakoikeCover } from './tanakoike/cover/cover';
import { ThemeSwitch } from './theme-switch';
import { TufteCover } from './tufte/cover/cover';
import { WisskhoCover } from './wisskho/cover/cover';
import { YamaedaCover } from './yamaeda/cover/cover';

import { DocCodeComponent } from '#core/components';
import { SITE_THEMES } from '#core/constants/themes';
import { MetaService } from '#core/services';
import { ROUTES, wrPath } from '#routes';

/** Every theme as a poster that opens the theme's own page. */
@Component({
  selector: 'ngwr-themes',
  templateUrl: './themes.html',
  styleUrl: './themes.scss',
  imports: [
    RouterLink,
    WrButton,
    WrTag,
    WrTypography,
    BeckstonCover,
    BrockingerCover,
    ChaudringCover,
    DanneburnCover,
    DocCodeComponent,
    Footer,
    DreybassCover,
    HerkinsCover,
    HowlivanCover,
    ImhofCover,
    KareCover,
    OxendrupCover,
    RamsiveCover,
    RatzlaffCover,
    RodkovskyCover,
    TanakoikeCover,
    TufteCover,
    WisskhoCover,
    YamaedaCover,
  ],
})
export default class ThemesPage {
  private readonly switch = inject(ThemeSwitch);

  protected readonly guide = wrPath(ROUTES.guides, ROUTES.guides.themes, ROUTES.guides.themes.overview);
  protected readonly on = inject(WrTheme).name;
  protected readonly themes = SITE_THEMES.flatMap(({ value, label, line }) =>
    value ? [{ value, label, line, url: wrPath(ROUTES.themes, { path: value, title: label }) }] : []
  );

  protected readonly styles = `// styles.scss
@use 'ngwr/theme';
@use 'ngwr/button';

@use 'ngwr/themes/ramsive';`;

  protected readonly attribute = `<html lang="en" data-wr-theme="ramsive">`;

  protected readonly runtime = `// or switch it while the app runs
inject(WrTheme).setName('ramsive');`;

  constructor() {
    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Themes');
    meta.setDescription('Opt-in themes for ngwr. Switch the whole catalog to another look with one stylesheet.');
    meta.setKeywords(['themes', ...this.themes.map(theme => theme.value), 'angular theme', 'data-wr-theme']);
  }

  protected toggle(name: WrThemeName, event: Event): void {
    void this.switch.to(this.on() === name ? null : name, event.currentTarget as HTMLElement);
  }
}
