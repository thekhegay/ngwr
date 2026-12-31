import type { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrCalendar, WrCalendarDay } from 'ngwr/calendar';
import { WrCalendarHarness } from 'ngwr/calendar/testing';
import { WrDatePicker, WrDateRangePicker } from 'ngwr/date-picker';
import { WrDatePickerHarness, WrDateRangePickerHarness } from 'ngwr/date-picker/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

@Component({
  imports: [WrCalendar, WrCalendarDay, WrDatePicker, WrDateRangePicker],
  template: `
    <wr-calendar [(date)]="picked" [min]="min">
      <ng-template wrCalendarDay let-date let-selected="selected" let-disabled="disabled">
        @if (!disabled) {
          {{ date.getDate() }} {{ unit() }}{{ selected ? ' picked' : '' }}
        }
      </ng-template>
    </wr-calendar>
    <wr-date-picker [(value)]="picked">
      <ng-template wrCalendarDay>single</ng-template>
    </wr-date-picker>
    <wr-date-picker mode="datetime" [(value)]="picked">
      <ng-template wrCalendarDay>timed</ng-template>
    </wr-date-picker>
    <wr-date-range-picker>
      <ng-template wrCalendarDay>ranged</ng-template>
    </wr-date-range-picker>
  `,
})
class Host {
  readonly min = new Date(2025, 0, 10);
  readonly picked = signal<Date | null>(new Date(2025, 0, 15));
  readonly unit = signal('EUR');
}

@Component({
  imports: [WrCalendar, WrCalendarDay],
  template: `
    <wr-calendar [date]="date">
      <ng-template wrCalendarDay><span aria-hidden="true">*</span><span>free</span></ng-template>
    </wr-calendar>
  `,
})
class Decorated {
  readonly date = new Date(2025, 0, 15);
}

describe('ng-template[wrCalendarDay]', () => {
  let fixture: ComponentFixture<Host>;

  const loader = (): HarnessLoader => TestbedHarnessEnvironment.loader(fixture);
  const calendar = (): Promise<WrCalendarHarness> => loader().getHarness(WrCalendarHarness);
  const cell = (day: string): HTMLElement =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.wr-calendar__day')].find(
      el =>
        !el.classList.contains('wr-calendar__day--out-of-month') &&
        el.querySelector('.wr-calendar__day-number')!.textContent === day
    )!;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('draws the content under the number and keeps the two apart for a harness', async () => {
    const day = await (await calendar()).getDay(20);

    expect(await day.getText()).toBe('20');
    expect(await day.getContentText()).toBe('20 EUR');
  });

  it('names the cell by its date and then by the content', async () => {
    const element = cell('20');
    const [own, content] = element.getAttribute('aria-labelledby')!.split(' ');

    expect(element.id).toBe(own);
    expect(element.getAttribute('aria-label')).toContain('January 20, 2025');
    expect(document.getElementById(content)!.textContent.trim()).toBe('20 EUR');
    expect(await (await (await calendar()).getDay(20)).getAccessibleName()).toMatch(/January 20, 2025 20 EUR$/);
  });

  it('follows the selection, the bounds and the app state', async () => {
    const harness = await calendar();
    expect(await (await harness.getDay(15)).getContentText()).toBe('15 EUR picked');
    expect(await (await harness.getDay(9)).getContentText()).toBe('');

    await (await harness.getDay(20)).click();
    fixture.componentInstance.unit.set('USD');

    expect(await (await harness.getDay(20)).getContentText()).toBe('20 USD picked');
    expect(await (await harness.getDay(15)).getContentText()).toBe('15 USD');
  });

  it('is forwarded by both pickers, in date and datetime mode', async () => {
    const [single, timed] = await loader().getAllHarnesses(WrDatePickerHarness);
    const range = await loader().getHarness(WrDateRangePickerHarness);

    for (const [picker, text] of [
      [single, 'single'],
      [timed, 'timed'],
      [range, 'ranged'],
    ] as const) {
      await picker.open();
      expect(await (await picker.getDays())[10].getContentText()).toBe(text);
      await picker.close();
    }
  });
});

@Component({
  imports: [WrCalendar],
  template: `<wr-calendar />`,
})
class Plain {}

describe('a calendar with no day template', () => {
  it('keeps the bare cell', async () => {
    const fixture = TestBed.createComponent(Plain);
    await fixture.whenStable();
    const day = (fixture.nativeElement as HTMLElement).querySelector('.wr-calendar__day')!;

    expect(day.children.length).toBe(0);
    expect(day.hasAttribute('id')).toBe(false);
    expect(day.hasAttribute('aria-labelledby')).toBe(false);
    expect(day.classList.contains('wr-calendar__day--custom')).toBe(false);
  });

  it('leaves a hidden mark out of the accessible name', async () => {
    const decorated = TestBed.createComponent(Decorated);
    const day = await (await TestbedHarnessEnvironment.loader(decorated).getHarness(WrCalendarHarness)).getDay(20);

    expect(await day.getContentText()).toBe('*free');
    expect(await day.getAccessibleName()).toMatch(/January 20, 2025 free$/);
    decorated.destroy();
  });
});
