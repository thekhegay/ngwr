import { Component } from '@angular/core';

import { WrAnchor, type WrAnchorLink } from 'ngwr/anchor';

@Component({
  selector: 'ngwr-anchor-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrAnchor],
  template: `<wr-anchor [links]="links" />`,
})
export default class AnchorPreview {
  // The sections the Anchor page has, so the links work in the overview.
  protected readonly links: readonly WrAnchorLink[] = [
    { id: 'installation', label: 'Installation' },
    { id: 'api', label: 'API' },
  ];
}
