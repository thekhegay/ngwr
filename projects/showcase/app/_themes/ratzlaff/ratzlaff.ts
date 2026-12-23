import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Gloss } from './gloss/gloss';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `ratzlaff` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-ratzlaff',
  templateUrl: './ratzlaff.html',
  imports: [Gloss, Poster, Shop, ThemePage, ThemeSection],
})
export default class ThemeRatzlaffPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.ratzlaff);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.ratzlaff);

  protected readonly gloss = [wrLink(reference, component, component.slider)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'Text on gel is always dark: white is lost in the light along the top.',
    fields: 'Sunk into the page. The one you are in glows.',
    choices: 'What is chosen turns to gel, the rest is clear plastic.',
    charts: 'Bars are tubes of glass. Neighbours stay apart for a colour-blind reader too.',
    table: 'Every other row is pale blue, the chosen one is blue.',
    navigation: 'The tabs are one capsule, and a step done is a ball of gel.',
    messages: 'Glass in the colour of the message. A tooltip and a toast are yellow, like a paper note.',
    windows: 'A dialog lies on the same stripes, and only its buttons shine.',
  };

  constructor() {
    inject(WornTheme).wear('ratzlaff', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Ratzlaff theme');
    meta.setDescription(
      'The ratzlaff theme of ngwr on live components: buttons of coloured gel, clear plastic, striped windows, and one number for the gloss.'
    );
    meta.setKeywords(['ratzlaff', 'theme', 'gel', 'gloss', 'stripes', 'dock', 'angular theme', 'data-wr-theme']);
  }
}
