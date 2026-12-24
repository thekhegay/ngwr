import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { withDates } from 'ngwr/date';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrTimePanel } from './time-panel';

@Component({
  imports: [WrTimePanel],
  template: `<wr-time-picker [format]="format()" [(value)]="value" />`,
})
class Host {
  readonly format = signal<'12h' | '24h'>('24h');
  readonly value = signal<Date | null>(new Date(2025, 0, 15, 11, 30));
}

describe('WrTimePanel stepper status', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const status = (): HTMLElement => root().querySelector<HTMLElement>('[role="status"]')!;
  const said = (): string => status().textContent.trim();
  const press = async (label: string): Promise<void> => {
    root().querySelector<HTMLButtonElement>(`[aria-label="${label}"]`)!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('is empty until a stepper is pressed', () => {
    expect(said()).toBe('');
  });

  it('says the new time after a press', async () => {
    await press('Increment hours');
    expect(said()).toBe('12:30');

    await press('Decrement minutes');
    expect(said()).toBe('12:29');
  });

  it('stays quiet while a box is typed in', async () => {
    await press('Increment minutes');
    const box = root().querySelector<HTMLInputElement>('[aria-label="Minutes"]')!;

    box.value = '45';
    box.dispatchEvent(new Event('input', { bubbles: true }));
    await fixture.whenStable();

    expect(said()).toBe('');
  });

  it('writes the meridiem, unless its own live region is reading a new one', async () => {
    fixture.componentInstance.format.set('12h');
    await fixture.whenStable();

    await press('Increment minutes');
    expect(said()).toBe('11:31 AM');

    await press('Increment hours');
    expect(said()).toBe('12:31');
    expect(root().querySelector('.wr-time-picker__label')!.textContent.trim()).toBe('PM');
  });

  it('leaves the AM / PM toggle to the meridiem label', async () => {
    fixture.componentInstance.format.set('12h');
    await fixture.whenStable();
    await press('Increment minutes');

    await press('Toggle AM / PM');

    expect(said()).toBe('');
  });
});
