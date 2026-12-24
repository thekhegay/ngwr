import { Component, DestroyRef, inject } from '@angular/core';

import { WrTypography } from 'ngwr/typography';

import { Calculator } from '../calculator/calculator';
import { Receiver } from '../receiver/receiver';
import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, guides } = ROUTES;
const component = reference.components;

/** The page of the `ramsive` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-ramsive',
  templateUrl: './ramsive.html',
  styleUrl: './ramsive.scss',
  imports: [Calculator, Receiver, ThemePage, ThemeSection, WrTypography],
})
export default class ThemeRamsivePage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.ramsive);
  protected readonly keys = [wrLink(reference, component, component.button)];

  protected readonly notes: ThemeNotes = {
    buttons:
      'A button stands above its panel and goes down a pixel when you press it. Keep one blue button on a screen: the main action.',
    fields: 'A field is sunk and a button stands out, so the hand knows where to write and where to press.',
    choices: 'You can read a position from across the room. Blue means on.',
    charts: 'Each chart stands alone on a clean ground, with a small caption.',
    table:
      'Figures are tabular, amounts line up at the end, a status has a colour. The current page is pressed in, like a key.',
    navigation: 'The open tab is underlined in the colour of text, because blue already has a job.',
    messages: 'Red is an error, green a success, yellow a warning.',
    windows:
      'A window lies above everything else, so its shadow is the softest. The buttons inside follow its corners.',
  };

  constructor() {
    inject(WornTheme).wear('ramsive', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Ramsive theme');
    meta.setDescription('The ramsive theme of ngwr on live components: raised keys, dials and a warm canvas.');
    meta.setKeywords(['ramsive', 'theme', 'skeuomorphic', 'braun', 'angular theme', 'data-wr-theme']);
  }
}
