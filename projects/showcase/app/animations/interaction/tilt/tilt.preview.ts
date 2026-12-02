import { Component } from '@angular/core';

import { WrTilt } from 'ngwr/animations/tilt';
import { WrCard } from 'ngwr/card';
import { WrTypography } from 'ngwr/typography';

@Component({
  selector: 'ngwr-tilt-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrTilt, WrCard, WrTypography],
  template: `
    <wr-card wrTilt>
      <p wrTypography variant="h5">Forms guide</p>
      <p wrTypography variant="body">Signal Forms, end to end.</p>
    </wr-card>
  `,
})
export default class TiltPreview {}
