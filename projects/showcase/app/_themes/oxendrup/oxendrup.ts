import { Component, DestroyRef, inject } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { weave } from './drawing';
import { Poster } from './poster/poster';
import { Purse } from './purse/purse';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `oxendrup` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-oxendrup',
  templateUrl: './oxendrup.html',
  styleUrl: './oxendrup.scss',
  imports: [Poster, Purse, Shop, ThemePage, ThemeSection],
})
export default class ThemeOxendrupPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.oxendrup);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.oxendrup);

  /** What lies under the window. */
  protected readonly weave = weave({ width: 1296, height: 540, threads: 20, swing: 215, near: 118, far: 430 });

  protected readonly purse = [wrLink(reference, component, component.badge)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'Thin arcs run over a coloured fill, in the colour of its label.',
    fields: 'A thin violet line around a lighter paper. Focus is a blue one over it.',
    choices: 'A switch that is on and the chosen day carry the engraving. Small boxes are flat.',
    charts: 'Bars are hatched with thin upright lines, and the best day is violet.',
    table: 'The dots are read without colour: three, two, one and a bar.',
    navigation: 'Steps are joined by the braid, and the open tab stands on a bar.',
    messages: 'The tint of the message, a dashed strip at its side and the dots in place of an icon.',
    windows: 'The braid runs across the top of a dialog.',
  };

  constructor() {
    inject(WornTheme).wear('oxendrup', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Oxendrup theme');
    meta.setDescription(
      'The oxendrup theme of ngwr on live components: engraved fills on cream paper, a braid between steps and signs made of dots.'
    );
    meta.setKeywords(['oxendrup', 'theme', 'engraving', 'braid', 'dots', 'angular theme', 'data-wr-theme']);
  }
}
