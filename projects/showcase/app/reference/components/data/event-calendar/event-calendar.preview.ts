import { Component, signal } from '@angular/core';

import { WrEventCalendar, type WrCalendarEvent, type WrCalendarView } from 'ngwr/event-calendar';

function at(dayOffset: number, hour: number, minutes = 0): Date {
  const date = new Date();
  date.setHours(0, 0, 0, 0);
  date.setDate(date.getDate() + dayOffset);
  date.setHours(hour, minutes, 0, 0);
  return date;
}

@Component({
  selector: 'ngwr-event-calendar-preview',
  host: { class: 'ngwr-preview ngwr-preview--fill' },
  imports: [WrEventCalendar],
  template: `<wr-event-calendar [events]="events" [(view)]="view" [(date)]="date" />`,
})
export default class EventCalendarPreview {
  protected readonly view = signal<WrCalendarView>('month');
  protected readonly date = signal(new Date());
  protected readonly events: readonly WrCalendarEvent[] = [
    { id: 1, title: 'Design review', start: at(0, 10), end: at(0, 11, 30), color: 'primary' },
    { id: 2, title: 'Standup', start: at(1, 9, 30), end: at(1, 9, 45), color: 'info' },
    { id: 3, title: 'Release window', start: at(1, 11), end: at(1, 13), color: 'warning' },
    { id: 4, title: 'Conference', start: at(2, 0), end: at(5, 0), allDay: true, color: 'info' },
    { id: 5, title: 'Retro', start: at(4, 15), end: at(4, 16), color: 'danger' },
  ];
}
