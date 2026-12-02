import { Component } from '@angular/core';

import { WrDateStamp } from 'ngwr/date-stamp';

@Component({
  selector: 'ngwr-date-stamp-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrDateStamp],
  template: `<wr-date-stamp value="2026-11-12T08:45:00Z" />`,
})
export default class DateStampPreview {}
