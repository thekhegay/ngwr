import { Component } from '@angular/core';

import { WrOrbit } from 'ngwr/animations/orbit';
import { WrIcon, provideWrIcons } from 'ngwr/icon';

import { BRAND_ICONS } from '#core/icons';

@Component({
  selector: 'ngwr-orbit-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrIcon, WrOrbit],
  providers: [provideWrIcons([...BRAND_ICONS])],
  template: `
    <wr-orbit text="Open source · MIT · Signals-first · ">
      <wr-icon name="ngwr" />
    </wr-orbit>
  `,
})
export default class OrbitPreview {}
