import { Component, signal } from '@angular/core';

import { WrCalendar } from 'ngwr/calendar';

@Component({
  selector: 'ngwr-calendar-preview',
  host: { class: 'ngwr-preview' },
  imports: [WrCalendar],
  template: `<wr-calendar [(date)]="date" />`,
})
export default class CalendarPreview {
  protected readonly date = signal<Date | null>(new Date(2026, 10, 12));
}
