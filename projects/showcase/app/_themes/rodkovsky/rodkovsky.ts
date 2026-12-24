import { Component, DestroyRef, inject } from '@angular/core';

import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Parcel } from './parcel/parcel';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, guides } = ROUTES;
const component = reference.components;

/** The page of the `rodkovsky` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-rodkovsky',
  templateUrl: './rodkovsky.html',
  imports: [Parcel, Poster, ThemePage, ThemeSection],
})
export default class ThemeRodkovskyPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.rodkovsky);

  protected readonly parcel = [
    wrLink(reference, component, component.slider),
    wrLink(reference, component, component.checkbox),
    wrLink(reference, component, component.radio),
    wrLink(reference, component, component.button),
  ];

  protected readonly notes: ThemeNotes = {
    buttons:
      'A button is an enamel plate with a thin line inside. Red calls. Under the pointer a button turns into its negative, and it is ochre while you press it.',
    fields:
      'The label is a sign on the frame. The frame is blue in focus and red with an error, and a disabled field is hatched.',
    choices: 'Blue means on. A solid ink plate means chosen, and today wears a red ring.',
    charts: 'The bars are laid in bricks and the best day is red. This year is a thick line, last year a thin one.',
    table: 'The head is a solid plate. A selected row has a blue edge.',
    navigation: 'An ink plate marks where you are. The current step is red.',
    messages: 'The sign stands on a plate of its own colour, so you read it from across the room.',
    windows: 'The heaviest frame on the page, and the title is a plate. There are no shadows.',
  };

  constructor() {
    inject(WornTheme).wear('rodkovsky', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Rodkovsky theme');
    meta.setDescription(
      'The rodkovsky theme of ngwr on live components: solid plates, double frames and a red that calls, after the posters of the twenties.'
    );
    meta.setKeywords(['rodkovsky', 'theme', 'constructivism', 'poster', 'angular theme', 'data-wr-theme']);
  }
}
