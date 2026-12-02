import { Component, signal } from '@angular/core';

import { WrInputOtp } from 'ngwr/input-otp';

@Component({
  selector: 'ngwr-input-otp-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrInputOtp],
  template: `<wr-input-otp [(value)]="code" />`,
})
export default class InputOtpPreview {
  protected readonly code = signal('4815');
}
