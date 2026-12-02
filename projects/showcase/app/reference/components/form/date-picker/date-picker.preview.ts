import { Component, signal } from '@angular/core';

import { WrDatePicker } from 'ngwr/date-picker';

@Component({
  selector: 'ngwr-date-picker-preview',
  host: { class: 'ngwr-preview ngwr-preview--field' },
  imports: [WrDatePicker],
  template: `<wr-date-picker placeholder="Pick a date" [(value)]="date" />`,
})
export default class DatePickerPreview {
  protected readonly date = signal<Date | null>(new Date(2026, 10, 12));
}
