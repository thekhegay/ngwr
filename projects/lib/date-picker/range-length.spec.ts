import type { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import {
  type WrDateRange,
  type WrDateRangePickerMode,
  type WrDateRangePreset,
  WrDateRangePicker,
} from 'ngwr/date-picker';
import { WrDateRangePickerHarness } from 'ngwr/date-picker/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

const day = (date: number, month = 0): Date => new Date(2025, month, date);

@Component({
  imports: [WrDateRangePicker],
  template: `
    <wr-date-range-picker
      #picker
      [mode]="mode()"
      format="dd.MM.yyyy"
      [minDays]="minDays()"
      [maxDays]="maxDays()"
      [presets]="presets"
      [(value)]="value"
    />
    <output>{{ errors(picker.inputErrors()) }}</output>
  `,
})
class Host {
  readonly mode = signal<WrDateRangePickerMode>('date');
  readonly minDays = signal<number | null>(3);
  readonly maxDays = signal<number | null>(7);
  readonly value = signal<WrDateRange | null>([day(10), null]);
  readonly presets: readonly WrDateRangePreset[] = [
    { label: 'Two', range: [day(1), day(2)] },
    { label: 'Seven', range: [day(1), day(7)] },
    { label: 'Eight', range: [day(1), day(8)] },
  ];

  errors(list: readonly { kind: string; end: string }[]): string {
    return list.map(error => `${error.end}:${error.kind}`).join(' ') || 'none';
  }
}

describe('WrDateRangePicker range length', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const reason = (): string => root().querySelector('output')!.textContent;
  const range = (): (string | null)[] =>
    (fixture.componentInstance.value() ?? [null, null]).map(end =>
      end ? `${end.getDate()}.${end.getMonth() + 1}` : null
    );
  const loader = (): HarnessLoader => TestbedHarnessEnvironment.loader(fixture);
  const picker = (): Promise<WrDateRangePickerHarness> => loader().getHarness(WrDateRangePickerHarness);

  const type = async (end: 0 | 1, text: string): Promise<void> => {
    const field = root().querySelectorAll('input')[end];
    field.value = text;
    field.dispatchEvent(new Event('input'));
    field.dispatchEvent(new FocusEvent('blur'));
    await fixture.whenStable();
  };

  const closed = async (harness: WrDateRangePickerHarness, days: number[]): Promise<boolean[]> =>
    Promise.all(days.map(async date => (await harness.getDay(date)).isDisabled()));

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('closes the days that break the limits after the first pick, both ways', async () => {
    const harness = await picker();
    await harness.open();

    expect(await closed(harness, [3, 4, 8, 9, 10, 11, 12, 16, 17])).toEqual([
      true,
      false,
      false,
      true,
      false,
      true,
      false,
      false,
      true,
    ]);
  });

  it('takes a second click before the first one', async () => {
    const harness = await picker();
    await harness.open();
    await harness.selectDay(4);

    expect(range()).toEqual(['4.1', '10.1']);
  });

  it('unpicks the first day when it cannot be a range by itself', async () => {
    const harness = await picker();
    await harness.open();
    await harness.selectDay(10);

    expect(range()).toEqual([null, null]);
    expect(await closed(harness, [9, 11, 30])).toEqual([false, false, false]);
  });

  it('closes nothing before the first pick or after the second', async () => {
    fixture.componentInstance.value.set([day(10), day(14)]);
    const harness = await picker();
    await harness.open();

    expect(await closed(harness, [11, 30])).toEqual([false, false]);
  });

  it('refuses a typed end that makes the range too long or too short', async () => {
    await type(1, '17.01.2025');
    expect(reason()).toBe('end:maxDays');
    expect(range()).toEqual(['10.1', null]);

    await type(1, '11.01.2025');
    expect(reason()).toBe('end:minDays');

    await type(1, '16.01.2025');
    expect(reason()).toBe('none');
    expect(range()).toEqual(['10.1', '16.1']);
  });

  it('moves a whole typed range, measuring the two new ends together', async () => {
    fixture.componentInstance.value.set([day(10), day(14)]);
    await fixture.whenStable();

    await type(0, '01.03.2025');
    expect(reason()).toBe('start:maxDays');
    await type(1, '05.03.2025');

    expect(reason()).toBe('none');
    expect(range()).toEqual(['1.3', '5.3']);
  });

  it('accepts a refused end once the other is emptied', async () => {
    await type(1, '30.01.2025');
    await type(0, '');

    expect(reason()).toBe('none');
    expect(range()).toEqual([null, '30.1']);
  });

  it('reads refused text again when a limit moves', async () => {
    await type(1, '30.01.2025');
    fixture.componentInstance.maxDays.set(31);
    await fixture.whenStable();

    expect(range()).toEqual(['10.1', '30.1']);
  });

  it('disables the presets that break the limits', async () => {
    const harness = await picker();
    await harness.open();

    await expect(harness.selectPreset('Two')).rejects.toThrow(/disabled/);
    await expect(harness.selectPreset('Eight')).rejects.toThrow(/disabled/);
    await harness.selectPreset('Seven');
    expect(range()).toEqual(['1.1', '7.1']);
  });

  it('draws no preview to a closed day', async () => {
    const harness = await picker();
    await harness.open();
    const preview = (): number => document.querySelectorAll('.wr-calendar__day--range-preview').length;
    const hover = async (date: string): Promise<void> => {
      [...document.querySelectorAll<HTMLElement>('.wr-calendar__day:not(.wr-calendar__day--out-of-month)')]
        .find(cell => cell.textContent.trim() === date)!
        .dispatchEvent(new MouseEvent('mouseenter'));
      await fixture.whenStable();
    };

    await hover('15');
    expect(preview()).toBe(4);
    await hover('25');
    expect(preview()).toBe(0);
  });

  it('counts a range of months by its first and last day', async () => {
    fixture.componentInstance.mode.set('month');
    fixture.componentInstance.minDays.set(null);
    fixture.componentInstance.maxDays.set(60);
    fixture.componentInstance.value.set([day(1), null]);
    await fixture.whenStable();
    const harness = await picker();
    await harness.open();
    const chips = [...document.querySelectorAll<HTMLButtonElement>('.wr-calendar__chip')];

    expect(chips.slice(0, 3).map(chip => chip.disabled)).toEqual([false, false, true]);
  });
});
