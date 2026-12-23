import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { ReliefMap } from './map/map';
import { Poster } from './poster/poster';
import { STOPS } from './terrain';
import { Walk } from './walk/walk';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `imhof` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-imhof',
  templateUrl: './imhof.html',
  imports: [Poster, ReliefMap, Shop, ThemePage, ThemeSection, Walk],
})
export default class ThemeImhofPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.imhof);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.imhof);

  /** The stop of the trail the walker stands at, on the map and on the slider. */
  protected readonly step = signal(40);
  protected readonly stop = computed(() => STOPS[this.step()]);

  protected readonly walk = [
    wrLink(reference, component, component.slider),
    wrLink(reference, component, component.statistic),
  ];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'The pointer draws a contour line inside a button, and a press draws a second one.',
    fields: 'A thin line, and two pixels of blue around the field at work.',
    choices: 'The chosen day is a peak seen from above.',
    charts: 'Bars are tinted by height: the taller the bar, the closer to the snow.',
    table: 'Two lines of ink over the head and one under it.',
    navigation: 'Tabs in italic, and the sign of a peak between the links.',
    messages: 'The tint of the message inside a line of its own colour.',
    windows: 'A window stands in a double frame, as a sheet of a map does.',
  };

  constructor() {
    inject(WornTheme).wear('imhof', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Imhof theme');
    meta.setDescription(
      'The imhof theme of ngwr on live components: contour lines under the pointer, bars tinted by height, windows in a double frame and headings in italic.'
    );
    meta.setKeywords(['imhof', 'theme', 'contour', 'relief', 'map', 'angular theme', 'data-wr-theme']);
  }
}
