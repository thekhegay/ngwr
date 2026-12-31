import { Component, DestroyRef, inject } from '@angular/core';

import { provideWrIcons } from 'ngwr/icon';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Poster } from './poster/poster';
import { Rows } from './rows/rows';
import { SIGN_ICONS } from './signs';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `chaudring` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-chaudring',
  templateUrl: './chaudring.html',
  styleUrl: './chaudring.scss',
  imports: [Poster, Rows, Shop, ThemePage, ThemeSection],
  providers: [provideWrIcons(SIGN_ICONS)],
})
export default class ThemeChaudringPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.chaudring);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.chaudring);

  protected readonly signs = {
    info: 'sign-note',
    success: 'sign-good',
    warning: 'sign-care',
    danger: 'sign-bad',
    fresh: 'sign-fresh',
  } as const;

  protected readonly rows = [
    wrLink(reference, component, component.list),
    wrLink(reference, component, component.switch),
    wrLink(reference, component, component.dialog),
    wrLink(reference, component, component.bottomNav),
  ];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'A plain key is paper. A colour shines, and a press takes the shine off.',
    fields: 'A key stands out, a field is pressed in.',
    choices: 'A switch tells its state by a sign as well as by a colour.',
    charts: 'Light falls on each bar from one side.',
    table: 'A ball with a sign tells the status.',
    navigation: 'Every crumb is a key with an arrow back.',
    messages: 'The same ball, larger.',
    windows: 'A question is blue, whichever scheme the page is in.',
  };

  constructor() {
    inject(WornTheme).wear('chaudring', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Chaudring theme');
    meta.setDescription(
      'The chaudring theme of ngwr on live components: white rows on thin stripes, glossy keys, balls with a sign and a phone whose screen works.'
    );
    meta.setKeywords(['chaudring', 'theme', 'gloss', 'pinstripe', 'list', 'switch', 'angular theme', 'data-wr-theme']);
  }
}
