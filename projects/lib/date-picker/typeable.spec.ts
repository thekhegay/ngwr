import type { HarnessLoader } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { type WrDateRange, WrDatePicker, WrDateRangePicker } from 'ngwr/date-picker';
import { WrDatePickerHarness, WrDateRangePickerHarness } from 'ngwr/date-picker/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

@Component({
  imports: [WrDatePicker, WrDateRangePicker],
  template: `
    <wr-date-picker format="dd.MM.yyyy" [typeable]="typeable()" [clearable]="clearable()" [(value)]="value" />
    <wr-date-range-picker format="dd.MM.yyyy" [typeable]="typeable()" [clearable]="clearable()" [(value)]="range" />
  `,
})
class Host {
  readonly typeable = signal(false);
  readonly clearable = signal(false);
  readonly value = signal<Date | null>(new Date(2025, 0, 15));
  readonly range = signal<WrDateRange | null>([new Date(2025, 0, 10), new Date(2025, 0, 20)]);
}

describe('date pickers with [typeable]="false"', () => {
  let fixture: ComponentFixture<Host>;

  const inputs = (): HTMLInputElement[] => [...(fixture.nativeElement as HTMLElement).querySelectorAll('input')];
  const press = async (field: HTMLInputElement, key: string): Promise<boolean> => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    field.dispatchEvent(event);
    await fixture.whenStable();
    return event.defaultPrevented;
  };
  const loader = (): HarnessLoader => TestbedHarnessEnvironment.loader(fixture);

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('asks a phone for no keyboard, without turning read-only', () => {
    for (const field of inputs()) {
      expect(field.getAttribute('inputmode')).toBe('none');
      expect(field.readOnly).toBe(false);
    }
  });

  it('cancels typing before it shows, and puts back what cannot be cancelled', async () => {
    for (const field of inputs()) {
      const text = field.value;
      const before = new InputEvent('beforeinput', { inputType: 'insertText', cancelable: true });
      field.dispatchEvent(before);
      expect(before.defaultPrevented).toBe(true);

      field.value = '01.02.2025';
      field.dispatchEvent(new InputEvent('input'));
      await fixture.whenStable();
      expect(field.value).toBe(text);
    }
    expect(fixture.componentInstance.value()).toEqual(new Date(2025, 0, 15));
  });

  it('keeps the value under Backspace and Delete unless it is clearable', async () => {
    for (const field of inputs()) {
      expect(await press(field, 'Backspace')).toBe(true);
      expect(await press(field, 'Delete')).toBe(true);
    }
    expect(fixture.componentInstance.value()).not.toBeNull();
    expect(fixture.componentInstance.range()![0]).not.toBeNull();
  });

  it('clears the field the key was pressed in when it is clearable', async () => {
    fixture.componentInstance.clearable.set(true);
    await fixture.whenStable();
    const [single, start] = inputs();

    await press(single, 'Backspace');
    await press(start, 'Delete');

    expect(fixture.componentInstance.value()).toBeNull();
    expect(fixture.componentInstance.range()![0]).toBeNull();
    expect(fixture.componentInstance.range()![1]).toEqual(new Date(2025, 0, 20));
  });

  it('picks from the panel as before', async () => {
    const picker = await loader().getHarness(WrDatePickerHarness);
    await picker.open();
    await picker.selectDay(21);

    expect(fixture.componentInstance.value()).toEqual(new Date(2025, 0, 21));
  });

  it('tells a harness, which clears by the button and refuses to type', async () => {
    const picker = await loader().getHarness(WrDatePickerHarness);
    const range = await loader().getHarness(WrDateRangePickerHarness);
    expect(await picker.isTypeable()).toBe(false);
    expect(await range.isTypeable()).toBe(false);
    await expect(picker.setValueText('01.02.2025')).rejects.toThrow(/typeable/);
    await expect(range.setStartText('01.02.2025')).rejects.toThrow(/typeable/);
    await expect(picker.clear()).rejects.toThrow(/clearable/);

    fixture.componentInstance.clearable.set(true);
    await picker.clear();
    await range.clear();

    expect(fixture.componentInstance.value()).toBeNull();
    expect(fixture.componentInstance.range()).toEqual([null, null]);
  });

  it('changes nothing by default', async () => {
    fixture.componentInstance.typeable.set(true);
    await fixture.whenStable();
    const [single] = inputs();

    expect(single.hasAttribute('inputmode')).toBe(false);
    expect(await press(single, 'Backspace')).toBe(false);
  });
});
