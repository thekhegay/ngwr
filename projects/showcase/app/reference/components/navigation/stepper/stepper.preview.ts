import { Component, signal } from '@angular/core';

import { WrStep, WrStepper } from 'ngwr/stepper';

@Component({
  selector: 'ngwr-stepper-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrStep, WrStepper],
  template: `
    <wr-stepper [(active)]="active">
      <wr-step label="Account">Tell us about your account.</wr-step>
      <wr-step label="Profile" description="Optional">Fill in your profile details.</wr-step>
      <wr-step label="Confirm">Review and submit.</wr-step>
    </wr-stepper>
  `,
})
export default class StepperPreview {
  protected readonly active = signal(1);
}
