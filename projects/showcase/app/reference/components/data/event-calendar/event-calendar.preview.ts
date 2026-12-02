import { Component, signal } from '@angular/core';

import { WrEventCalendar, type WrCalendarEvent, type WrCalendarView } from 'ngwr/event-calendar';

/** A fixed week, so the server and the browser draw the same days. */
const at = (day: number, hour: number, minutes = 0): Date => new Date(2026, 10, day, hour, minutes);

@Component({
  selector: 'ngwr-event-calendar-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrEventCalendar],
  template: `
    <wr-event-calendar [events]="events" [dayStartHour]="9" [dayEndHour]="14" [(view)]="view" [(date)]="date" />
  `,
})
export default class EventCalendarPreview {
  protected readonly view = signal<WrCalendarView>('week');
  protected readonly date = signal(at(11, 0));
  protected readonly events: readonly WrCalendarEvent[] = [
    { id: 1, title: 'Standup', start: at(10, 9, 30), end: at(10, 10), color: 'info' },
    { id: 2, title: 'Design review', start: at(11, 10), end: at(11, 11, 30), color: 'primary' },
    { id: 3, title: 'Release window', start: at(12, 11), end: at(12, 13), color: 'warning' },
    { id: 4, title: 'Retro', start: at(13, 12), end: at(13, 13), color: 'danger' },
  ];
}
