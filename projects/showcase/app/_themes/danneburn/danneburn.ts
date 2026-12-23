import { Component, DestroyRef, inject } from '@angular/core';

import type { ThemeNotes } from '../theme-page/theme-notes';
import { ThemePage } from '../theme-page/theme-page';
import { ThemeSection } from '../theme-section/theme-section';

import { Launch } from './launch/launch';
import { Poster } from './poster/poster';

import { MetaService, WornTheme } from '#core/services';
import { ROUTES, wrLink, wrPath } from '#routes';

const { reference, guides } = ROUTES;
const component = reference.components;

/** The page of the `danneburn` theme, which it wears while it is open. */
@Component({
  selector: 'ngwr-theme-danneburn',
  templateUrl: './danneburn.html',
  imports: [Launch, Poster, ThemePage, ThemeSection],
})
export default class ThemeDanneburnPage {
  protected readonly guide = wrPath(guides, guides.themes, guides.themes.danneburn);

  protected readonly launch = [
    wrLink(reference, component, component.switch),
    wrLink(reference, component, component.button),
  ];

  protected readonly notes: ThemeNotes = {
    buttons: 'A capsule in one line. Red is the main action. A button you cannot press yet is dashed.',
    fields:
      'At rest a field is a silver capsule with no line. The line comes when you work in the field, and a red one means an error.',
    choices: 'Ink means on. The red lamp marks the choice, the handle and today.',
    charts: 'Bars, curve and ring come from the same line. Red marks what matters most.',
    table: 'Hairlines and a lot of air. A selected row lies in a capsule.',
    navigation: 'The line runs under the tabs and goes round the open one.',
    messages:
      'Three kinds are quiet, with the colour only in the ring. A fault is red all over, so you cannot miss it.',
    windows: 'A window is a sheet on black. There are no shadows.',
  };

  constructor() {
    inject(WornTheme).wear('danneburn', inject(DestroyRef));

    const meta = inject(MetaService);
    meta.setCanonicalURL();
    meta.setTitle('Danneburn theme');
    meta.setDescription(
      'The danneburn theme of ngwr on live components: one round line, silver capsules and a red lamp, after a standards manual of 1975.'
    );
    meta.setKeywords(['danneburn', 'theme', 'standards manual', 'seventies', 'angular theme', 'data-wr-theme']);
  }
}
