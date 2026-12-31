import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Poster } from './poster/poster';
import { Signs } from './signs/signs';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `wisskho` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-wisskho',
  templateUrl: './wisskho.html',
  styleUrl: './wisskho.scss',
  imports: [Poster, Shop, Signs, ThemePage, ThemeSection],
})
export default class ThemeWisskhoPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.wisskho);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.wisskho);

  protected readonly signs = [
    wrLink(reference, component, component.button),
    wrLink(reference, component, component.breadcrumbs),
    wrLink(reference, component, component.stepper),
  ];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'Only the main one is yellow, and on white it stands in a black line.',
    fields: 'A line of 2px. A figure of the code stands on a flap.',
    choices: 'What is chosen is yellow.',
    charts: 'Bars are the colour of the board, and the best day is yellow.',
    table: 'A status reads like the number of a gate.',
    navigation: 'The arrow stands on the current step and between the crumbs.',
    messages: 'The plate at the start says what kind of message it is.',
    windows: 'The dialog hangs on two rods, like a sign under the ceiling.',
  };

  constructor() {
    inject(WornTheme).wear('wisskho', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Wisskho theme');
    meta.setDescription(
      'The wisskho theme of ngwr on live components: yellow signs in a black line, totals on a flap board and an arrow that leads through the steps.'
    );
    meta.setKeywords(['wisskho', 'theme', 'signs', 'flap board', 'arrow', 'angular theme', 'data-wr-theme']);
  }
}
