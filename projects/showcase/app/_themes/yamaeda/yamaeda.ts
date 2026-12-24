import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { CamelliaDrawing } from './camellia/camellia';
import { camellia, vine } from './drawing';
import { Poster } from './poster/poster';
import { Shelf } from './shelf/shelf';
import { VineDrawing } from './vine/vine';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `yamaeda` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-yamaeda',
  templateUrl: './yamaeda.html',
  styleUrl: './yamaeda.scss',
  imports: [CamelliaDrawing, Poster, Shelf, Shop, ThemePage, ThemeSection, VineDrawing],
})
export default class ThemeYamaedaPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.yamaeda);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.yamaeda);

  /** What lies under the window. */
  protected readonly spray = vine({
    from: [60, 300, 0.02],
    length: 520,
    side: -1,
    width: 7,
    seed: 21,
    root: -0.0003,
    late: 6,
    twigs: 0.55,
  });
  protected readonly flower = camellia(30, 312, 92, 0.2, 4);

  protected readonly shelf = [
    wrLink(reference, component, component.card),
    wrLink(reference, component, component.button),
    wrLink(reference, component, component.radio),
  ];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'The main button and danger are both warm, so danger has a second line inside.',
    fields: 'A thin rose-brown line around the same leaf.',
    choices: 'The chosen day opens into a flower.',
    charts: 'Bars with round tops, and raspberry for the best day.',
    table: 'Raspberry under the head, a hairline between the rows.',
    navigation: 'Tabs in a book face, and a leaf for every step.',
    messages: 'A soft ground in the colour of the message, and no frame.',
    windows: 'A drawing lies only under a window, where nothing is read.',
  };

  constructor() {
    inject(WornTheme).wear('yamaeda', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Yamaeda theme');
    meta.setDescription(
      'The yamaeda theme of ngwr on live components: a warm page, a thin line, a corner cut like a leaf, mint as a material and a chosen day that opens into a flower.'
    );
    meta.setKeywords(['yamaeda', 'theme', 'art deco', 'leaf corner', 'flower', 'angular theme', 'data-wr-theme']);
  }
}
