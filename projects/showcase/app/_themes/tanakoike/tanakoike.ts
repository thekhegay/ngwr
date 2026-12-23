import { Component, DestroyRef, inject } from '@angular/core';

import { provideWrIcons } from 'ngwr/icon';

import { Shop } from '../shop/shop';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Cat } from './cat/cat';
import { Cup } from './cup/cup';
import { FACES, HAND_ICONS } from './hand';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, charts, guides } = ROUTES;
const component = reference.components;

/** The page of the `tanakoike` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-tanakoike',
  templateUrl: './tanakoike.html',
  imports: [Cat, Cup, Poster, Shop, ThemePage, ThemeSection],
  providers: [provideWrIcons(HAND_ICONS)],
})
export default class ThemeTanakoikePage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.tanakoike);
  protected readonly url = wrPath(ROUTES.themes, ROUTES.themes.tanakoike);

  protected readonly shop = [
    wrLink(reference, component, component.sidebar),
    wrLink(reference, component, component.statistic),
    wrLink(charts, charts.barChart),
    wrLink(reference, component, component.progress),
    wrLink(reference, component, component.table),
  ];
  protected readonly cup = [
    wrLink(reference, component, component.switch),
    wrLink(reference, component, component.button),
  ];

  protected readonly faces = FACES;
  protected readonly signs = {
    info: 'hand-note',
    success: 'hand-good',
    warning: 'hand-care',
    danger: 'hand-bad',
    fresh: 'hand-new',
  } as const;

  protected readonly notes: ThemeNotes = {
    buttons: 'Burgundy calls, vermilion warns. Under the pointer the line is drawn again.',
    fields: 'One brush line, a little heavier at the bottom. It turns burgundy while you write.',
    choices: 'What you pick is circled by hand.',
    charts:
      'Cardboard columns, burgundy for the best day. The colours stand in an order a colour-blind reader can tell.',
    table: 'A status is a colour, a sign and a word. The selected row is cardboard.',
    navigation: 'The open tab gets a stroke of the brush. A finished step is filled in.',
    messages: 'A flat plane of colour, a sign and a few words.',
    windows: 'A white sheet in a thick line. The cat is not included.',
  };

  constructor() {
    inject(WornTheme).wear('tanakoike', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Tanakoike theme');
    meta.setDescription(
      'The tanakoike theme of ngwr on live components: a white page, cardboard, flat colours and one line drawn by hand.'
    );
    meta.setKeywords(['tanakoike', 'theme', 'cardboard', 'brush', 'flat colour', 'angular theme', 'data-wr-theme']);
  }
}
