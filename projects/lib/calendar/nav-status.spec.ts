import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { WrCalendar } from './calendar';

@Component({
  imports: [WrCalendar],
  template: `<wr-calendar showToday [(date)]="date" />`,
})
class Host {
  readonly date = signal<Date | null>(new Date(2026, 2, 15));
}

describe('WrCalendar header navigation status', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const status = (): HTMLElement => root().querySelector<HTMLElement>('[role="status"]')!;
  const said = (): string => status().textContent.trim();
  const title = (): string => root().querySelector('.wr-calendar__label')!.textContent.trim();
  const click = async (selector: string): Promise<void> => {
    root().querySelector<HTMLElement>(selector)!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('is there and empty on the first render, outside the label button', () => {
    expect(said()).toBe('');
    expect(status().closest('button')).toBeNull();
  });

  it('says what the title shows after previous and next', async () => {
    await click('.wr-calendar__nav--next');
    expect(said()).toBe('April 2026');

    await click('.wr-calendar__nav--prev');
    expect(said()).toBe('March 2026');
  });

  it('says the year on the month view', async () => {
    await click('.wr-calendar__label');
    expect(said()).toBe('');

    await click('.wr-calendar__nav--next');
    expect(said()).toBe('2027');
  });

  it('says the month Today lands on, a second press too', async () => {
    await click('.wr-calendar__today');
    const first = status().textContent;
    expect(said()).toBe(title());

    await click('.wr-calendar__today');
    expect(said()).toBe(title());
    expect(status().textContent).not.toBe(first);
  });

  it('stays quiet on arrow keys and on a value written from outside', async () => {
    fixture.componentInstance.date.set(new Date(2026, 7, 3));
    await fixture.whenStable();
    expect(said()).toBe('');

    await click('.wr-calendar__nav--next');
    root()
      .querySelector('.wr-calendar__day[tabindex="0"]')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'PageDown', bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(said()).toBe('');
  });
});
