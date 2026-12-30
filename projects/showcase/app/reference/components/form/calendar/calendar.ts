import { Component, signal } from '@angular/core';
import { FormField, form, readonly, required } from '@angular/forms/signals';

import { WrCalendar, WrCalendarDay, type WrCalendarRange } from 'ngwr/calendar';
import { type WrDateRange, WrDateRangePicker } from 'ngwr/date-picker';
import { WrFormField } from 'ngwr/form';
import { WrKbd } from 'ngwr/keyboard';
import { WrSwitch } from 'ngwr/switch';

import CalendarPreview from './calendar.preview';

import {
  DocApiComponent,
  type DocCodeFile,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-calendar-page',
  templateUrl: './calendar.html',
  imports: [
    CalendarPreview,
    DocOverviewComponent,
    FormField,
    WrCalendar,
    WrCalendarDay,
    WrDateRangePicker,
    WrFormField,
    WrKbd,
    WrSwitch,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class CalendarPageComponent {
  protected readonly single = signal<Date | null>(new Date());
  protected readonly todayPick = signal<Date | null>(null);
  protected readonly range = signal<WrCalendarRange>([null, null]);

  protected readonly today = new Date();
  protected readonly night = signal<Date | null>(null);
  protected readonly stay = signal<WrDateRange | null>(null);

  /** A made-up rate: dearer on Friday and Saturday nights. */
  protected price(date: Date): number {
    return date.getDay() === 5 || date.getDay() === 6 ? 140 : 95;
  }

  protected readonly minDate = new Date(new Date().getFullYear(), 0, 1);
  protected readonly maxDate = new Date(new Date().getFullYear(), 11, 31);
  protected readonly isWeekday = (d: Date): boolean => d.getDay() > 0 && d.getDay() < 6;

  /**
   * The bounds demo gets its own date, and starts empty. Sharing `single` let a
   * click in the unbounded calendar above write a date this one's own `min` /
   * `max` / `dateFilter` reject — `isSelected` compares days and `isDisabled`
   * reads the bounds, so the cell rendered selected AND disabled at once, and
   * `viewDate` follows an out-of-range year into a grid with nothing enabled.
   * Empty rather than seeded because a seed has to dodge both the weekend
   * filter and the year bounds, and the routes are prerendered — a Saturday
   * build would ship the broken render as static HTML.
   */
  protected readonly bounded = signal<Date | null>(null);
  protected readonly week = signal<Date | null>(new Date());
  protected readonly quarter = signal<Date | null>(new Date());
  protected readonly months = signal<WrCalendarRange>([null, null]);

  protected readonly snippets = {
    single: `<wr-calendar [(date)]="picked" />`,

    today: `<wr-calendar showToday [(date)]="picked" />`,

    range: `<wr-calendar mode="range" [(range)]="picked" />`,

    day: `<wr-calendar [(date)]="night" [min]="today">
  <ng-template wrCalendarDay let-date let-disabled="disabled">
    @if (!disabled) {
      \${{ price(date) }}
    }
  </ng-template>
</wr-calendar>`,

    dayTs: `import { WrCalendar, WrCalendarDay } from 'ngwr/calendar';

@Component({ imports: [WrCalendar, WrCalendarDay] })
export class Booking {
  protected readonly night = signal<Date | null>(null);
  protected readonly today = new Date();

  protected price(date: Date): number {
    return date.getDay() === 5 || date.getDay() === 6 ? 140 : 95;
  }
}`,

    granularity: `<wr-calendar granularity="week" [(date)]="week" />
<wr-calendar granularity="quarter" [(date)]="quarter" />
<wr-calendar granularity="month" mode="range" [(range)]="months" />`,

    bounds: `<wr-calendar
  [(date)]="picked"
  [min]="firstOfYear"
  [max]="lastOfYear"
  [dateFilter]="isWeekday"
/>`,
  };

  protected readonly locked = signal(false);
  private readonly model = signal<{ due: Date | null }>({ due: null });
  protected readonly task = form(this.model, path => {
    required(path.due, { message: 'Pick a day.' });
    readonly(path.due, () => this.locked());
  });

  protected readonly formFiles: readonly DocCodeFile[] = [
    {
      label: 'HTML',
      language: 'angular-html',
      code: `<wr-form-field label="Due date">
  <wr-calendar [formField]="task.due" />
</wr-form-field>
<wr-switch [(checked)]="locked">Read-only</wr-switch>`,
    },
    {
      label: 'TS',
      language: 'angular-ts',
      code: `import { Component, signal } from '@angular/core';
import { FormField, form, readonly, required } from '@angular/forms/signals';

import { WrCalendar } from 'ngwr/calendar';
import { WrFormField } from 'ngwr/form';
import { WrSwitch } from 'ngwr/switch';

@Component({
  selector: 'app-task',
  templateUrl: './task.html',
  imports: [FormField, WrCalendar, WrFormField, WrSwitch],
})
export class Task {
  protected readonly locked = signal(false);
  private readonly model = signal<{ due: Date | null }>({ due: null });
  protected readonly task = form(this.model, path => {
    required(path.due, { message: 'Pick a day.' });
    readonly(path.due, () => this.locked());
  });
}`,
    },
  ];

  protected readonly api = API.WrCalendar;
}
