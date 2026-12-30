import { Component, DestroyRef, inject, signal, viewChild } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrStep, WrStepper } from 'ngwr/stepper';

import StepperPreview from './stepper.preview';

import {
  DocApiComponent,
  type DocApiRow,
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
    DocApiComponent,
  ],
})
export default class StepperPageComponent {
  protected readonly basic = signal(0);
  protected readonly linear = signal(0);
  protected readonly status = signal(1);
  protected readonly vertical = signal(0);
  protected readonly narrow = signal(0);
  protected readonly compact = signal(1);
  protected readonly linearStepper = viewChild<WrStepper>('linearStepper');

  protected linearNext(): void {
    this.linearStepper()?.next();
  }

  protected linearPrev(): void {
    this.linearStepper()?.prev();
  }

  protected readonly saved = signal(0);
  protected readonly saveState = signal('Click a step header.');
  private saves = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    });
  }

  /** Stands in for a request: answers after a moment, and fails every second time. */
  protected save(step: number): void {
    if (this.saveTimer !== null) clearTimeout(this.saveTimer);
    this.saveState.set('Saving…');
    this.saveTimer = setTimeout(() => {
      this.saveTimer = null;
      if (++this.saves % 2 === 0) {
        this.saveState.set('The save failed: still on the same step.');
        return;
      }
      this.saved.set(step);
      this.saveState.set('Saved.');
    }, 600);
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

    controlledHtml: `<wr-stepper controlled [active]="step()" (activeRequest)="save($event)">
  <wr-step label="Account">…</wr-step>
  <wr-step label="Profile">…</wr-step>
  <wr-step label="Confirm">…</wr-step>
</wr-stepper>`,
    controlledTs: `private readonly drafts = inject(DraftService);

readonly step = signal(0);
private latest = 0;

async save(next: number): Promise<void> {
  const request = ++this.latest;
  try {
    await this.drafts.save();
    if (request === this.latest) this.step.set(next);
  } catch {
    // Still on the step that failed to save.
  }
}`,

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
      default: 'true',
    },
    {
      name: 'compact',
      description: "In a narrow box, keep the row and draw only the current step's label.",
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
    {
      name: 'controlled',
      description:
        'Leave `active` to the app: a header click, `next()`, `prev()` and `goTo()` emit `activeRequest` and write nothing.',
      type: 'boolean',
      default: 'false',
    },
    {
      name: '(activeRequest)',
      description: 'The step the user asked for. Emitted only while `controlled`.',
      type: 'number',
      default: '—',
    },
    {
      name: 'next() / prev() / goTo(i)',
      description: 'Imperative navigation. While `controlled` they ask through `activeRequest`.',
      type: 'method',
      default: '—',
    },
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
