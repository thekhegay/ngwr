import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { plantId } from './drawing';
import { Plants } from './plants/plants';
import { Poster } from './poster/poster';
import { Print } from './print/print';
import { Sheets } from './sheets/sheets';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `herkins` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-herkins',
  templateUrl: './herkins.html',
  styleUrl: './herkins.scss',
  imports: [Plants, Poster, Print, Sheets, Shop, ThemePage, ThemeSection],
})
export default class ThemeHerkinsPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.herkins);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.herkins);
  /** What grows at the foot of the menu. */
  protected readonly weed = `#${plantId('weed')}`;

  protected readonly sheets = [wrLink(reference, component, component.empty)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'A fill is laid on with a brush, so its sides are uneven.',
    fields: 'A thin line around plain paper. Focus is amber.',
    choices: 'A slider is a ruler, and the chosen day is one stroke of the brush.',
    charts: 'Every series has a colour of its own, and blue is only the first.',
    table: 'The names of the columns are set in the book face over a line of ink.',
    navigation: 'The open tab stands on a dimension line, like a measured part.',
    messages: 'A pale tint and one thin line in the colour of the message.',
    windows: 'A window lies on a print.',
  };

  constructor() {
    inject(WornTheme).wear('herkins', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Herkins theme');
    meta.setDescription(
      'The herkins theme of ngwr on live components: fills laid on with a brush, thin lines and white plants on Prussian blue.'
    );
    meta.setKeywords(['herkins', 'theme', 'cyanotype', 'blueprint', 'botanical', 'angular theme', 'data-wr-theme']);
  }
}
