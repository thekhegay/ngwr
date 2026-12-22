import { Component, DestroyRef, inject } from '@angular/core';

import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Poster } from './poster/poster';
import { Ticket } from './ticket/ticket';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, guides } = ROUTES;
const component = reference.components;

/** The page of the `brockinger` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-brockinger',
  templateUrl: './brockinger.html',
  imports: [Poster, ThemePage, ThemeSection, Ticket],
})
export default class ThemeBrockingerPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.brockinger);

  protected readonly ticket = [
    wrLink(reference, component, component.radio),
    wrLink(reference, component, component.inputNumber),
    wrLink(reference, component, component.button),
  ];

  protected readonly notes: ThemeNotes = {
    buttons:
      'A red fill is the main action, a red frame is a dangerous one. Under the pointer a button fills with ink at once.',
    fields:
      'A form is one printed sheet. The label and the value share a cell, and neighbours share a rule. A cell with an error is red as a whole, a disabled one is grey.',
    choices: 'A solid fill means chosen. Red means now: today, the open tab, the current step.',
    charts:
      'A large number, heavy marks and one red bar for the best day. The values stand on the bars, so there is no grid.',
    table: 'Rules hold it together. Amounts line up at the end, and a status is a solid block.',
    navigation: 'Red marks where you are.',
    messages: 'Solid colour, no pale tints. The icon and the title say the same as the colour does.',
    windows: 'There are no shadows. A heavy frame sets a window apart from the page.',
  };

  constructor() {
    inject(WornTheme).wear('brockinger', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Brockinger theme');
    meta.setDescription(
      'The brockinger theme of ngwr on live components: paper, ink and one red, after Swiss posters.'
    );
    meta.setKeywords(['brockinger', 'theme', 'swiss', 'poster', 'angular theme', 'data-wr-theme']);
  }
}
