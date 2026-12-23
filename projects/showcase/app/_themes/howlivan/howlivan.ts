import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Floating } from './floating/floating';
import { Frame } from './frame/frame';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `howlivan` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-howlivan',
  templateUrl: './howlivan.html',
  imports: [Floating, Frame, Poster, Shop, ThemePage, ThemeSection],
})
export default class ThemeHowlivanPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.howlivan);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.howlivan);

  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];
  protected readonly floating = [wrLink(reference, component, component.window)];

  protected readonly notes: ThemeNotes = {
    buttons: 'Four lines of light and shade make a key. A press turns them inside out.',
    fields: 'White is only where one reads or types.',
    choices: 'The chosen option is pressed in over a check of two greys.',
    charts: 'Bars in the same relief, each chart on a sheet of its own.',
    table: 'The head is a row of keys, and the chosen row is a plane of blue.',
    navigation: 'The open tab stands taller and has no line under it.',
    messages: 'Each kind on a plate of its colour. A progress fills block by block.',
    windows: 'A plate with a bar of blue, over the same desk.',
  };

  constructor() {
    inject(WornTheme).wear('howlivan', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Howlivan theme');
    meta.setDescription(
      'The howlivan theme of ngwr on live components: grey plates in relief, sunk white fields, windows with a blue bar and a desk with a game on it.'
    );
    meta.setKeywords(['howlivan', 'theme', 'relief', 'bevel', 'desktop', 'window', 'angular theme', 'data-wr-theme']);
  }
}
