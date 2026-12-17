import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { form, metadata, schema } from '@angular/forms/signals';

import { provideWr } from 'ngwr';
import { withDates } from 'ngwr/date';
import { WR_FIELD, type WrFieldSpec } from 'ngwr/form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrSchemaForm } from './schema-form';

interface Booking {
  readonly day: string;
  readonly plain: Date | null;
  readonly at: Date | null;
  readonly month: Date | null;
}

@Component({ imports: [WrSchemaForm], template: `<wr-schema-form [field]="booking" />` })
class Host {
  readonly model = signal<Booking>({ day: '2026-03-14', plain: null, at: null, month: null });
  readonly booking = form(
    this.model,
    schema<Booking>(path => {
      metadata(path.day, WR_FIELD, () => ({ kind: 'date', valueFormat: 'day' }));
      metadata(path.plain, WR_FIELD, () => ({ kind: 'date' }));
      metadata(path.at, WR_FIELD, () => ({ kind: 'date', mode: 'time' }));
      metadata(path.month, WR_FIELD, () => ({ kind: 'date', mode: 'month' }));
    })
  );
}

/** One `date` field over `value`, described by `spec`. */
function hostOf(value: Date | string, spec: Omit<WrFieldSpec, 'kind'>): new () => unknown {
  @Component({ imports: [WrSchemaForm], template: `<wr-schema-form [field]="f" />` })
  class One {
    readonly model = signal<{ when: Date | string }>({ when: value });
    readonly f = form(
      this.model,
      schema<{ when: Date | string }>(path => metadata(path.when, WR_FIELD, () => ({ kind: 'date', ...spec })))
    );
  }
  return One;
}

describe('<wr-schema-form> date fields', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-GB' }))] });
  });

  afterEach(() => vi.restoreAllMocks());

  it('draws the mode and the value format the spec names', async () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    const pickers = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('wr-date-picker')];
    const mode = (el: HTMLElement): string => [...el.classList].find(c => /--(date|time|datetime|month)$/.test(c))!;

    expect(pickers.map(mode)).toEqual([
      'wr-date-picker--date',
      'wr-date-picker--date',
      'wr-date-picker--time',
      'wr-date-picker--month',
    ]);
    // `data-day` is on the host only while the model is a day string.
    expect(pickers.map(el => el.getAttribute('data-day'))).toEqual(['2026-03-14', null, null, null]);
    expect(pickers[0].querySelector('input')!.value).toBe('14/03/2026');
    expect(fixture.componentInstance.model().day).toBe('2026-03-14');
    fixture.destroy();
  });

  it.each<[string, Date | string, Omit<WrFieldSpec, 'kind'>, boolean]>([
    ['a day string under the default format', '2026-03-14', {}, true],
    ['a day string under valueFormat day', '2026-03-14', { valueFormat: 'day' }, false],
    ['a Date under the default format', new Date(2026, 2, 14), {}, false],
    ['a Date under valueFormat day', new Date(2026, 2, 14), { valueFormat: 'day' }, true],
    ['a Date in time mode, which ignores valueFormat day', new Date(2026, 2, 14), { mode: 'time' }, false],
  ])('checks %s against what the picker writes', (_, value, spec, warns) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    const fixture = TestBed.createComponent(hostOf(value, spec));
    fixture.detectChanges();

    const mismatch = warn.mock.calls.filter(call => String(call[0]).includes(`described as kind 'date'`));
    expect(mismatch).toHaveLength(warns ? 1 : 0);
    fixture.destroy();
  });
});
