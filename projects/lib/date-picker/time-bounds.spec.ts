import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrDatePicker } from 'ngwr/date-picker';
import { WrDatePickerHarness } from 'ngwr/date-picker/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

@Component({
  imports: [WrDatePicker],
  template: `
    <wr-date-picker
      #picker
      [mode]="mode()"
      format="dd.MM.yyyy HH:mm"
      [timeFormat]="timeFormat()"
      [minTime]="minTime()"
      [maxTime]="maxTime()"
      [(value)]="value"
    />
    <output>{{ picker.inputError()?.kind ?? 'none' }}</output>
  `,
})
class Host {
  readonly mode = signal<'time' | 'datetime'>('datetime');
  readonly timeFormat = signal<'12h' | '24h'>('24h');
  readonly minTime = signal<string | null>('09:00');
  readonly maxTime = signal<string | null>('18:00');
  readonly value = signal<Date | null>(new Date(2025, 0, 15, 10, 0));
}

describe('WrDatePicker time bounds', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector('input')!;
  const reason = (): string => root().querySelector('output')!.textContent;
  const clock = (): string => {
    const value = fixture.componentInstance.value();
    return value ? `${value.getDate()} ${value.getHours()}:${value.getMinutes()}` : 'none';
  };
  const picker = (): Promise<WrDatePickerHarness> =>
    TestbedHarnessEnvironment.loader(fixture).getHarness(WrDatePickerHarness);

  const type = async (text: string): Promise<void> => {
    field().value = text;
    field().dispatchEvent(new Event('input'));
    field().dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('refuses typed text outside the bounds on any day, keeping the value', async () => {
    await type('20.01.2025 08:59');
    expect(reason()).toBe('minTime');
    expect(clock()).toBe('15 10:0');

    await type('20.01.2025 18:01');
    expect(reason()).toBe('maxTime');

    await type('20.01.2025 18:00');
    expect(reason()).toBe('none');
    expect(clock()).toBe('20 18:0');
  });

  it('reads refused text again when a bound moves', async () => {
    await type('20.01.2025 19:00');

    fixture.componentInstance.maxTime.set('20:00');
    await fixture.whenStable();

    expect(reason()).toBe('none');
    expect(clock()).toBe('20 19:0');
  });

  it('shows a value set outside the bounds as it is', async () => {
    fixture.componentInstance.value.set(new Date(2025, 0, 15, 7, 30));
    await fixture.whenStable();

    expect(field().value).toBe('15.01.2025 07:30');
  });

  it('stops the steppers at the bounds', async () => {
    fixture.componentInstance.value.set(new Date(2025, 0, 15, 18, 0));
    const harness = await picker();
    await harness.open();

    expect(await harness.canStepTime('hours', 1)).toBe(false);
    expect(await harness.canStepTime('minutes', 1)).toBe(false);
    expect(await harness.canStepTime('hours', -1)).toBe(true);
    await harness.stepTime('hours', 1);
    expect(clock()).toBe('15 18:0');
    expect(document.querySelector('.wr-time-picker [role="status"]')!.textContent).toBe('');
  });

  it('moves the minutes into the bounds with the hour', async () => {
    fixture.componentInstance.maxTime.set('18:15');
    fixture.componentInstance.value.set(new Date(2025, 0, 15, 17, 45));
    const harness = await picker();
    await harness.open();
    await harness.stepTime('hours', 1);

    expect(clock()).toBe('15 18:15');
  });

  it('brings a value from outside the bounds to the nearer one, never past it', async () => {
    fixture.componentInstance.value.set(new Date(2025, 0, 15, 7, 0));
    const harness = await picker();
    await harness.open();

    expect(await harness.canStepTime('hours', -1)).toBe(false);
    await harness.stepTime('minutes', 1);
    expect(clock()).toBe('15 9:0');
  });

  it('refuses a box, and takes the number once it is inside', async () => {
    const harness = await picker();
    await harness.open();

    await harness.setTime({ hours: 20 });
    expect(clock()).toBe('15 10:0');
    await harness.setTime({ hours: 17 });
    expect(clock()).toBe('15 17:0');
  });

  it('lands the AM / PM toggle inside the other half of the day', async () => {
    fixture.componentInstance.timeFormat.set('12h');
    const harness = await picker();
    await harness.open();
    await harness.toggleMeridiem();

    expect(clock()).toBe('15 18:0');
  });

  it('gives a day picked with no value a time inside the bounds', async () => {
    // One minute is allowed, whatever the clock says.
    fixture.componentInstance.maxTime.set('09:00');
    fixture.componentInstance.value.set(null);
    const harness = await picker();
    await harness.open();
    expect(await harness.getTime()).toBe('09:00');
    await harness.selectDay(20);

    expect(clock()).toBe('20 9:0');
  });

  it('holds in time mode too', async () => {
    fixture.componentInstance.mode.set('time');
    fixture.componentInstance.maxTime.set('09:00');
    fixture.componentInstance.value.set(null);
    await fixture.whenStable();
    const harness = await picker();
    await harness.open();

    expect(await harness.getTime()).toBe('09:00');
    expect(await harness.canStepTime('hours', -1)).toBe(false);
  });

  it('writes nothing on the steppers without bounds', async () => {
    fixture.componentInstance.minTime.set(null);
    fixture.componentInstance.maxTime.set(null);
    const harness = await picker();
    await harness.open();

    expect(document.querySelector('.wr-time-picker [aria-disabled]')).toBeNull();
  });
});
