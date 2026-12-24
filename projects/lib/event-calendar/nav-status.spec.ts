import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { WrEventCalendar } from './event-calendar';
import type { WrCalendarView } from './types';

@Component({
  imports: [WrEventCalendar],
  template: `<wr-event-calendar [(date)]="date" [(view)]="view" />`,
})
class Host {
  readonly date = signal(new Date(2026, 2, 15));
  readonly view = signal<WrCalendarView>('month');
}

describe('WrEventCalendar header navigation status', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const said = (): string => root().querySelector('[role="status"]')!.textContent.trim();
  const title = (): string => root().querySelector('.wr-event-calendar__title')!.textContent.trim();
  const click = async (selector: string): Promise<void> => {
    root().querySelector<HTMLElement>(selector)!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('is empty on the first render', () => {
    expect(said()).toBe('');
  });

  it('says what the title shows after previous, next and Today', async () => {
    await click('.wr-event-calendar__step--next');
    expect(said()).toBe('April 2026');

    await click('.wr-event-calendar__step--prev');
    expect(said()).toBe('March 2026');

    await click('.wr-event-calendar__today');
    expect(said()).toBe(title());
  });

  it('says the day on the day view', async () => {
    fixture.componentInstance.view.set('day');
    await fixture.whenStable();
    expect(said()).toBe('');

    await click('.wr-event-calendar__step--next');
    expect(said()).toBe(title());
    expect(said()).toContain('16');
  });

  it('stays quiet when the date is written from outside', async () => {
    await click('.wr-event-calendar__step--next');
    fixture.componentInstance.date.set(new Date(2026, 7, 3));
    await fixture.whenStable();

    expect(said()).toBe('');
  });
});
