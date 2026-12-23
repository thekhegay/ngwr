import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { provideWrIcons } from 'ngwr/icon';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Icons } from './icons/icons';
import { patternImage, PATTERNS, PIXEL_ICONS } from './pixels';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `kare` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-kare',
  templateUrl: './kare.html',
  // The desk and the stage under the dialog are covered with one pattern.
  host: { '[style.--ngwr-kare-pattern]': 'cover()' },
  imports: [Icons, Poster, Shop, ThemePage, ThemeSection],
  providers: [provideWrIcons(PIXEL_ICONS)],
})
export default class ThemeKarePage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.kare);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.kare);

  protected readonly pattern = signal(0);
  protected readonly cover = computed(() => patternImage(PATTERNS[this.pattern()].rows));

  protected readonly icons = [wrLink(reference, component, component.icon)];
  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];

  protected readonly signs = {
    info: 'pixel-note',
    success: 'pixel-good',
    warning: 'pixel-care',
    danger: 'pixel-bad',
    fresh: 'pixel-new',
  } as const;

  protected readonly notes: ThemeNotes = {
    buttons: 'A shadow comes under the pointer, and a pressed button is its negative.',
    fields: 'One line. A closed field is drawn in dots.',
    choices: 'A cross instead of a tick, as in the first windows.',
    charts: 'Each series has a colour and a pattern, so a chart reads in black and white too.',
    table: 'Dots between the rows. The chosen row is its negative.',
    navigation: 'The open tab stands taller, and the way ahead is dotted.',
    messages: 'A sign on a plate of colour, in a line with a hard shadow.',
    windows: 'A line inside a line, over the same pattern as the desk.',
  };

  constructor() {
    inject(WornTheme).wear('kare', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Kare theme');
    meta.setDescription(
      'The kare theme of ngwr on live components: black on white in single cells, patterns for greys, negatives for what is chosen, and a magnifier to draw in.'
    );
    meta.setKeywords(['kare', 'theme', 'pixel', 'pattern', 'black and white', 'angular theme', 'data-wr-theme']);
  }
}
