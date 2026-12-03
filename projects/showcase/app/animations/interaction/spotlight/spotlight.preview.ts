import { Component } from '@angular/core';

import { WrSpotlight } from 'ngwr/animations/spotlight';
import { WrCard } from 'ngwr/card';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-spotlight-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrSpotlight, WrCard, WrTypography],
  template: `
    <wr-card wrSpotlight>
      <p wrTypography variant="h5">Signals first</p>
      <p wrTypography variant="body">Every input, output and state is a signal.</p>
    </wr-card>
  `,
})
export default class SpotlightPreview {}
