import { Component, DestroyRef, inject } from '@angular/core';

import { TriangleAlert } from 'lucide';
import { provideWrIcons, wrLucideIcons } from 'ngwr/icon';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Multiples } from './multiples/multiples';
import { Poster } from './poster/poster';
import { Report } from './report/report';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `tufte` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-tufte',
  templateUrl: './tufte.html',
  imports: [Multiples, Poster, Report, Shop, ThemePage, ThemeSection],
  providers: [provideWrIcons(wrLucideIcons({ warning: TriangleAlert }))],
})
export default class ThemeTuftePage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.tufte);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.tufte);

  protected readonly report = [wrLink(charts, charts.sparkline)];
  protected readonly multiples = [wrLink(charts, charts.lineChart)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly signs = { success: 'checkmark', warning: 'warning', danger: 'close', fresh: 'plus' } as const;

  protected readonly notes: ThemeNotes = {
    buttons: 'A thin line, and ink for the main one. A quiet button is a word in italic.',
    fields: 'One rule in place of a frame.',
    choices: 'What is chosen is set in italic, over a red rule.',
    charts: 'The grid is cut into the bars. The pie has the same shares beside it as strips, which are easier to read.',
    table: 'Three rules hold the table. There is none between the rows.',
    navigation: 'The red rule shows where you are.',
    messages: 'A line of colour over the words, and no plate.',
    windows: 'A line of ink, and no shadow.',
  };

  constructor() {
    inject(WornTheme).wear('tufte', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Tufte theme');
    meta.setDescription(
      'The tufte theme of ngwr on live components: ink on the data alone, italic for what is chosen, a red rule for where to look, and charts the size of a word.'
    );
    meta.setKeywords(['tufte', 'theme', 'serif', 'sparkline', 'small multiples', 'angular theme', 'data-wr-theme']);
  }
}
