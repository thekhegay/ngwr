import { Component, signal, viewChild } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrStep, WrStepper } from 'ngwr/stepper';

import StepperPreview from './stepper.preview';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

@Component({
  selector: 'ngwr-stepper-page',
  templateUrl: './stepper.html',
  imports: [
    StepperPreview,
    DocOverviewComponent,
    WrStepper,
    WrStep,
    WrButton,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class StepperPageComponent {
  protected readonly basic = signal(0);
  protected readonly linear = signal(0);
  protected readonly status = signal(1);
  protected readonly vertical = signal(0);
  protected readonly narrow = signal(0);
  protected readonly linearStepper = viewChild<WrStepper>('linearStepper');

  protected linearNext(): void {
    this.linearStepper()?.next();
  }

  protected linearPrev(): void {
    this.linearStepper()?.prev();
  }

  protected readonly snippets = {
    basic: `<wr-stepper [(active)]="step">
  <wr-step label="Account">Account form…</wr-step>
  <wr-step label="Profile" description="Optional">Profile form…</wr-step>
  <wr-step label="Confirm">Review and submit…</wr-step>
</wr-stepper>`,

    linear: `<wr-stepper #stepper [(active)]="step" linear>
  <wr-step label="One" [completed]="oneDone()">…</wr-step>
  <wr-step label="Two" [completed]="twoDone()">…</wr-step>
  <wr-step label="Three">…</wr-step>
</wr-stepper>

<button (click)="stepper.next()">Next</button>`,

    status: `<wr-stepper [(active)]="step">
  <wr-step label="Account">…</wr-step>
  <wr-step label="Address" status="error">…</wr-step>
  <wr-step label="Payment" status="warning">…</wr-step>
  <wr-step label="Confirm">…</wr-step>
</wr-stepper>`,

    vertical: `<wr-stepper [(active)]="step" orientation="vertical">
  <wr-step label="Pick a plan">…</wr-step>
  <wr-step label="Billing">…</wr-step>
  <wr-step label="Done">…</wr-step>
</wr-stepper>`,
  };

  protected readonly api: readonly DocApiRow[] = [
    { name: '[(active)]', description: 'Active step index (two-way bindable).', type: 'number', default: '0' },
    {
      name: 'orientation',
      description: 'Layout direction.',
      type: "'horizontal' | 'vertical'",
      default: "'horizontal'",
    },
    {
      name: 'linear',
      description: 'Lock steps after the latest completed one.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'responsive',
      description: 'Turn vertical when the stepper itself is narrow.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: 'optionalLabel',
      description: 'The word of the "optional" badge. Falls back to `stepper.optional`.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'completedLabel',
      description: 'The word read after a completed step. Falls back to `stepper.completed`.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'errorLabel',
      description: 'The word read after a step in error. Falls back to `stepper.error`.',
      type: 'string | null',
      default: 'null',
    },
    {
      name: 'warningLabel',
      description: 'The word read after a step in warning. Falls back to `stepper.warning`.',
      type: 'string | null',
      default: 'null',
    },
    { name: 'next() / prev() / goTo(i)', description: 'Imperative navigation.', type: 'method', default: '—' },
    { name: '<wr-step>.label', description: 'Header text.', type: 'string', default: "''" },
    { name: '<wr-step>.description', description: 'Secondary header text.', type: 'string', default: "''" },
    {
      name: '<wr-step>.optional',
      description: 'Marks the step as optional in the header.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: '<wr-step>.completed',
      description: 'Override completion. When null, derived from `active > index`.',
      type: 'boolean | null',
      default: 'null',
    },
    {
      name: '<wr-step>.status',
      description: 'Flags a problem in the header. Does not change navigation.',
      type: "'error' | 'warning' | null",
      default: 'null',
    },
    { name: '<wr-step>.disabled', description: 'Blocks header clicks.', type: 'boolean', default: 'false' },
  ];
}
