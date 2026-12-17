import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrStep } from './step';
import { WrStepper } from './stepper';

@Component({
  imports: [WrStepper, WrStep],
  template: `
    <wr-stepper
      [controlled]="controlled()"
      [linear]="linear()"
      [active]="active()"
      (activeChange)="changes.push($event)"
      (activeRequest)="requests.push($event)"
    >
      <wr-step label="Account" [completed]="accountDone()">Account body</wr-step>
      <wr-step label="Address">Address body</wr-step>
      @if (showReview()) {
        <wr-step label="Review" [disabled]="reviewDisabled()">Review body</wr-step>
      }
    </wr-stepper>
  `,
})
class Host {
  readonly stepper = viewChild.required(WrStepper);
  readonly controlled = signal(true);
  readonly linear = signal(false);
  readonly active = signal(0);
  readonly accountDone = signal<boolean | null>(null);
  readonly reviewDisabled = signal(false);
  readonly showReview = signal(true);
  readonly changes: number[] = [];
  readonly requests: number[] = [];
}

/**
 * A controlled stepper asks and never writes. A wizard that saves a step on the
 * server binds `active` one way, so a header click has to come out as
 * `activeRequest` and leave the stepper on the step the app last showed.
 */
describe('WrStepper controlled', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const headers = (): HTMLButtonElement[] => [
    ...root().querySelectorAll<HTMLButtonElement>('.wr-stepper__header-button'),
  ];
  const current = (): string | undefined =>
    headers()
      .find(header => header.getAttribute('aria-current') === 'step')
      ?.querySelector('.wr-stepper__label')
      ?.textContent.trim();
  const body = (): string => root().querySelector('.wr-step--active')!.textContent.trim();
  const click = (index: number): void => {
    headers()[index].click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('asks for the step of a clicked header and stays where it is', () => {
    click(2);

    expect(host().requests).toEqual([2]);
    expect(host().changes).toEqual([]);
    expect(current()).toBe('Account');
    expect(body()).toBe('Account body');
  });

  it('moves when the app writes the step it was asked for', () => {
    click(1);
    host().active.set(host().requests[0]);
    fixture.detectChanges();

    expect(current()).toBe('Address');
    expect(body()).toBe('Address body');
    expect(host().changes).toEqual([]);
  });

  it('asks through next, prev and goTo too', () => {
    host().active.set(1);
    fixture.detectChanges();

    host().stepper().next();
    host().stepper().prev();
    host().stepper().goTo(0);
    fixture.detectChanges();

    expect(host().requests).toEqual([2, 0, 0]);
    expect(current()).toBe('Address');
  });

  it('asks for nothing when the step asked for is the one shown', () => {
    click(0);
    host().stepper().prev();
    host().stepper().goTo(-4);

    expect(host().requests).toEqual([]);
  });

  it('asks for a whole step, and for the first one on a number that is not finite', () => {
    host().active.set(1);
    fixture.detectChanges();

    host().stepper().goTo(1.5);
    host().stepper().goTo(Number.NaN);
    host().stepper().goTo(2.9);

    expect(host().requests).toEqual([0, 2]);
  });

  it('keeps the rules of linear and of a disabled step', () => {
    host().linear.set(true);
    host().accountDone.set(false);
    host().reviewDisabled.set(true);
    fixture.detectChanges();

    click(1);
    click(2);
    expect(host().requests).toEqual([]);

    host().accountDone.set(true);
    fixture.detectChanges();
    click(1);
    expect(host().requests).toEqual([1]);
  });

  it('asks for the nearest step when the bound one is out of range', () => {
    host().active.set(2);
    fixture.detectChanges();
    host().showReview.set(false);
    fixture.detectChanges();

    expect(host().requests).toEqual([1]);
    expect(host().changes).toEqual([]);
  });

  it('requests the last step for Infinity, the first for NaN and -Infinity', () => {
    host().active.set(1);
    fixture.detectChanges();
    host().stepper().goTo(Number.POSITIVE_INFINITY);
    host().stepper().goTo(Number.NaN);
    host().stepper().goTo(Number.NEGATIVE_INFINITY);

    expect(host().requests).toEqual([2, 0, 0]);
  });

  it('writes the step itself once it is no longer controlled', () => {
    host().controlled.set(false);
    fixture.detectChanges();
    click(1);

    expect(host().requests).toEqual([]);
    expect(host().changes).toEqual([1]);
    expect(current()).toBe('Address');
  });
});
