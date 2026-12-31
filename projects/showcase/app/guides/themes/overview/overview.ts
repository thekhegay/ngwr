import { Component } from '@angular/core';
import { RouterLink } from '@angular/router';

import {
  DocCodeComponent,
  DocPageComponent,
  DocRichPipe,
  DocSectionComponent,
  DocSeeAlsoComponent,
  type DocSeeAlsoLink,
} from '#core/components';

interface Part {
  readonly what: string;
  readonly where: string;
}

@Component({
  selector: 'ngwr-gs-themes-overview-page',
  templateUrl: './overview.html',
  imports: [DocCodeComponent, DocPageComponent, DocRichPipe, DocSectionComponent, DocSeeAlsoComponent, RouterLink],
})
export default class ThemesOverviewGuidePageComponent {
  protected readonly snippets = {
    styles: `// styles.scss
@use 'ngwr/theme';
@use 'ngwr/button';
@use 'ngwr/input';

// The theme. It changes nothing until the attribute below is set.
@use 'ngwr/themes/ramsive';`,

    attribute: `<!-- index.html -->
<html lang="en" data-wr-theme="ramsive">`,

    runtime: `import { Component, inject } from '@angular/core';
import { WrTheme } from 'ngwr/theme';

@Component({ /* … */ })
export class Settings {
  private readonly theme = inject(WrTheme);

  useRamsive(): void {
    this.theme.setName('ramsive');
  }

  useDefault(): void {
    this.theme.setName(null);
  }
}`,

    config: `import { provideWr } from 'ngwr';
import { withTheme } from 'ngwr/theme';

bootstrapApplication(App, {
  providers: [provideWr(withTheme({ defaultName: 'ramsive' }))],
});`,

    prePaint: `import { wrThemePrePaintScript } from 'ngwr/theme';

// Applies the stored scheme and the stored theme name before the first paint.
const script = wrThemePrePaintScript({ defaultName: 'ramsive' });`,

    own: `// themes/_acme.scss
$scope: ":root[data-wr-theme='acme']";

#{$scope} {
  --wr-color-canvas: light-dark(#f4f1ea, #0b1120);
  --wr-control-radius-md: 4px;
}

// A ghost button shows no box, so it takes no shadow either.
#{$scope} .wr-btn:not(.wr-btn--ghost) {
  --wr-btn-shadow: 0 1px 0 light-dark(rgb(0 0 0 / 20%), rgb(0 0 0 / 60%));

  // This rule outranks the states of the button, so set each state you change.
  &:active {
    --wr-btn-shadow: none;
    --wr-btn-active-translate: 0 1px;
  }
}`,
  };

  protected readonly parts: readonly Part[] = [
    { what: 'Tokens', where: 'On the root, under the attribute: colours, radii, shadows.' },
    { what: 'Component hooks', where: 'On the component class, under the attribute: `--wr-<name>-*` only.' },
    { what: 'Properties', where: 'None. A theme never writes `background` or `border` itself.' },
  ];

  protected readonly related: readonly DocSeeAlsoLink[] = [
    { kind: 'Guide', title: 'Ramsive', url: ['/guides/themes', 'ramsive'] },
    { kind: 'Guide', title: 'Brockinger', url: ['/guides/themes', 'brockinger'] },
    { kind: 'Guide', title: 'Rodkovsky', url: ['/guides/themes', 'rodkovsky'] },
    { kind: 'Guide', title: 'Danneburn', url: ['/guides/themes', 'danneburn'] },
    { kind: 'Guide', title: 'Tanakoike', url: ['/guides/themes', 'tanakoike'] },
    { kind: 'Guide', title: 'Beckston', url: ['/guides/themes', 'beckston'] },
    { kind: 'Guide', title: 'Ratzlaff', url: ['/guides/themes', 'ratzlaff'] },
    { kind: 'Guide', title: 'Kare', url: ['/guides/themes', 'kare'] },
    { kind: 'Guide', title: 'Tufte', url: ['/guides/themes', 'tufte'] },
    { kind: 'Guide', title: 'Yamaeda', url: ['/guides/themes', 'yamaeda'] },
    { kind: 'Guide', title: 'Imhof', url: ['/guides/themes', 'imhof'] },
    { kind: 'Guide', title: 'Howlivan', url: ['/guides/themes', 'howlivan'] },
    { kind: 'Guide', title: 'Oxendrup', url: ['/guides/themes', 'oxendrup'] },
    { kind: 'Guide', title: 'Dreybass', url: ['/guides/themes', 'dreybass'] },
    { kind: 'Guide', title: 'Wisskho', url: ['/guides/themes', 'wisskho'] },
    { kind: 'Guide', title: 'Chaudring', url: ['/guides/themes', 'chaudring'] },
    { kind: 'Guide', title: 'Herkins', url: ['/guides/themes', 'herkins'] },
    { kind: 'Guide', title: 'Theming', url: ['/guides', 'theming'] },
    { kind: 'Service', title: 'WrTheme', url: ['/reference/services', 'theme'] },
  ];
}
