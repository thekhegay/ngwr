import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Poster } from './poster/poster';
import { Route } from './route/route';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `beckston` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-beckston',
  templateUrl: './beckston.html',
  imports: [Poster, Route, Shop, ThemePage, ThemeSection],
})
export default class ThemeBeckstonPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.beckston);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.beckston);

  protected readonly route = [wrLink(reference, component, component.button)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'A flat plate in a frame of two pixels.',
    fields: 'The same frame. A state changes only its colour and the words beside it.',
    choices: 'A switch and a slider ride along a line. The chosen day gets a ring.',
    charts: 'Bars stand on the line. Neighbours stay apart for a colour-blind reader too.',
    table: 'A status is a piece of line, and each kind has a shape of its own.',
    navigation: 'Tabs, a path and steps are drawn in one way.',
    messages: 'A stop on a line of its own colour.',
    windows: 'A plate over the river. Nothing casts a shadow.',
  };

  constructor() {
    inject(WornTheme).wear('beckston', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Beckston theme');
    meta.setDescription(
      'The beckston theme of ngwr on live components: whatever goes in order is one thick line, a tick is a stop, and a ring says you are here.'
    );
    meta.setKeywords(['beckston', 'theme', 'line', 'diagram', 'ring', 'angular theme', 'data-wr-theme']);
  }
}
