import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import { ARROW } from '../arrow';

import { ROUTES, wrPath } from '#routes';

interface Sign {
  readonly label: string;
  readonly url: string;
  readonly glyph: string;
  /** Degrees the arrow of a yellow sign is turned by. */
  readonly turn?: number;
}

const { docs, reference, charts, guides, themes } = ROUTES;

/** The signs of the theme, and they lead: a yellow one to a part of the docs, a green one to what is known about it. */
@Component({
  selector: 'ngwr-wisskho-signs',
  templateUrl: './signs.html',
  styleUrl: './signs.scss',
  imports: [RouterLink],
})
export class Signs {
  protected readonly signs: readonly Sign[] = [
    { label: 'Installation', url: wrPath(docs, docs.installation), glyph: ARROW, turn: -90 },
    { label: 'Components', url: wrPath(reference, reference.components), glyph: ARROW, turn: -45 },
    { label: 'Charts', url: wrPath(charts), glyph: ARROW, turn: 0 },
    { label: 'Guide', url: wrPath(guides, guides.themes, guides.themes.wisskho), glyph: 'M12 10.5V20M12 4V7.2' },
    { label: 'All themes', url: wrPath(themes), glyph: 'M9 4.5L3.5 10 9 15.5M4 10H15a5 5 0 0 1 0 10H9' },
    {
      label: 'Colours',
      url: wrPath(guides, guides.tokens, guides.tokens.colors),
      glyph: 'M12 4C12 4 5.5 10.8 5.5 14.6a6.5 6.5 0 0 0 13 0C18.5 10.8 12 4 12 4Z',
    },
  ];
}
