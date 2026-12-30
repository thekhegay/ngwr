import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Poster } from './poster/poster';
import { Stripes } from './stripes/stripes';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `dreybass` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-dreybass',
  templateUrl: './dreybass.html',
  styleUrl: './dreybass.scss',
  imports: [Poster, Shop, Stripes, ThemePage, ThemeSection],
})
export default class ThemeDreybassPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.dreybass);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.dreybass);

  protected readonly stripes = [
    wrLink(reference, component, component.card),
    wrLink(reference, component, component.button),
  ];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'A key goes down under the finger and leaves a thin edge.',
    fields: 'A field has no edge: it is filled in, not pressed.',
    choices: 'The chosen period is a light key on a dark panel.',
    charts: 'Bars are blue, and the best day is ochre.',
    table: 'A status is a pill in the tint of its colour.',
    navigation: 'The stripes lead from step to step and hold the open tab.',
    messages: 'A soft tint with no frame. A toast and a tooltip are dark panels.',
    windows: 'The stripes turn behind the dialog.',
  };

  constructor() {
    inject(WornTheme).wear('dreybass', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Dreybass theme');
    meta.setDescription(
      'The dreybass theme of ngwr on live components: buttons that go down like keys, two stripes where something moves and a dark panel for what is chosen.'
    );
    meta.setKeywords(['dreybass', 'theme', 'keys', 'stripes', 'panel', 'angular theme', 'data-wr-theme']);
  }
}
