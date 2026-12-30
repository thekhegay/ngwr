import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { withDates } from 'ngwr/date';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrTimePanel } from './time-panel';

/**
 * The time stepper's accessible names, which are the only thing about it a unit
 * test can see: jsdom has no layout, so the three-column arrangement the harness
 * keys on is unreadable here.
 *
 * Every string on this panel used to be an English literal in the template, with
 * no catalog key and no override input — so `<wr-date-picker mode="time">` in a
 * Russian app announced its trigger "Открыть выбор времени" and its popup "Выбор
 * времени", and then every field and stepper INSIDE that popup in English.
 */
@Component({
  imports: [WrTimePanel],
  template: `<wr-time-picker [format]="format()" [showSeconds]="true" [value]="value()" />`,
})
class Host {
  readonly format = signal<'auto' | '12h' | '24h'>('24h');
  readonly value = signal<Date | null>(new Date(2025, 0, 15, 14, 30, 5));
}

describe('WrTimePanel accessible names', () => {
  beforeEach(() => localStorage.clear());

  const mount = async (providers: unknown[] = []): Promise<ReturnType<typeof TestBed.createComponent<Host>>> => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates()), ...(providers as never[])] });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  };

  const labels = (fixture: { nativeElement: HTMLElement }): string[] =>
    [...fixture.nativeElement.querySelectorAll('.wr-time-picker [aria-label]')].map(
      el => el.getAttribute('aria-label') ?? ''
    );

  const russian = [
    provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
    provideWrI18nStaticLoader({ ru: wrRu }),
  ];

  it('names every box and stepper from the catalog', async () => {
    const fixture = await mount(russian);

    expect(labels(fixture)).toEqual([
      'Увеличить часы',
      'Часы',
      'Уменьшить часы',
      'Увеличить минуты',
      'Минуты',
      'Уменьшить минуты',
      'Увеличить секунды',
      'Секунды',
      'Уменьшить секунды',
    ]);
  });

  it('names the meridiem toggle and speaks the meridiem itself', async () => {
    // The `aria-live` span is read out on every toggle, so "PM" beside a Russian
    // toggle button is the same mixed announcement one line further down.
    const fixture = await mount(russian);
    fixture.componentInstance.format.set('12h');
    fixture.detectChanges();

    expect(labels(fixture).filter(label => label.includes('ДП'))).toEqual([
      'Переключить ДП / ПП',
      'Переключить ДП / ПП',
    ]);
    const meridiem = (fixture.nativeElement as HTMLElement).querySelector('.wr-time-picker__label');
    expect(meridiem?.textContent?.trim()).toBe('ПП');
  });

  it('keeps the English fallbacks when nothing is configured', async () => {
    // What the picker specs and `WrTimePanelHarness` see. `WrI18n` is root-provided
    // with an empty catalog, so every key misses and the component's own defaults
    // reach the DOM unchanged.
    const fixture = await mount();

    expect(labels(fixture)).toEqual([
      'Increment hours',
      'Hours',
      'Decrement hours',
      'Increment minutes',
      'Minutes',
      'Decrement minutes',
      'Increment seconds',
      'Seconds',
      'Decrement seconds',
    ]);
  });
});

/** A two-way host: the panel's `value` is a `model()`, and a one-way binding never
 * hears what it emits. */
@Component({
  imports: [WrTimePanel],
  template: `<wr-time-picker format="24h" [(value)]="value" />`,
})
class TwoWayHost {
  readonly value = signal<Date | null>(new Date(2025, 0, 15, 14, 30, 5));
}

/**
 * The panel's NUMBERS, which the audit found disagreeing with the field two inches above
 * them (finding 5) and with the locale's own separator (finding 13a): a field printing
 * `١٥/٣/٢٠٢٦` over a panel printing `02 : 30`, and a Finnish field printing `14.30` over
 * a panel printing `14 : 30`.
 */
describe('WrTimePanel numerals and separator', () => {
  const mount = (locale: string): ReturnType<typeof TestBed.createComponent<Host>> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale }))] });
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.value.set(new Date(2025, 0, 15, 14, 30, 5));
    fixture.detectChanges();
    return fixture;
  };

  const boxes = (fixture: { nativeElement: HTMLElement }): string[] =>
    [...fixture.nativeElement.querySelectorAll<HTMLInputElement>('.wr-time-picker__input')].map(el => el.value);

  const separators = (fixture: { nativeElement: HTMLElement }): string[] =>
    [...fixture.nativeElement.querySelectorAll('.wr-time-picker__sep')].map(el => el.textContent?.trim() ?? '');

  it('writes the hours in the locale numbering system', () => {
    // The host pins `24h`, so the reference 14:30:05 stays on a 24-hour clock.
    expect(boxes(mount('en-US'))).toEqual(['14', '30', '05']);
    // Arabic-Indic, the same digits `Intl` gives the field beside this panel.
    expect(boxes(mount('ar-SA'))).toEqual(['\u0661\u0664', '\u0663\u0660', '\u0660\u0665']);
  });

  it('separates the columns the way the locale does', () => {
    expect(separators(mount('de-DE'))).toEqual([':', ':']);
    // Finnish writes `14.30`, and the colon was a literal in the template.
    expect(separators(mount('fi-FI'))).toEqual(['.', '.']);
  });

  it('reads a typed number in either the locale digits or ASCII', () => {
    // An Arabic keyboard sends `٠٩`, which `Number()` reads as NaN — the handler used to
    // drop it silently. A Latin keyboard on the same page sends `09`.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'ar-SA' }))] });
    const fixture = TestBed.createComponent(TwoWayHost);
    fixture.detectChanges();
    const hours = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-time-picker__input')!;

    hours.value = '\u0660\u0669';
    hours.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.value()!.getHours()).toBe(9);

    hours.value = '07';
    hours.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.value()!.getHours()).toBe(7);
  });
});

@Component({
  imports: [WrTimePanel],
  template: `<wr-time-picker format="12h" [(value)]="value" />`,
})
class TwelveHourHost {
  readonly value = signal<Date | null>(new Date(2025, 0, 15, 10, 30));
}

/**
 * Typing into the hours box one key at a time, the way a browser does: each keystroke
 * lands on whatever the box holds after the previous one was rendered.
 */
describe('WrTimePanel typed hours', () => {
  const mount = (): ReturnType<typeof TestBed.createComponent<TwelveHourHost>> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideWr(withDates({ locale: 'en-US' }))] });
    const fixture = TestBed.createComponent(TwelveHourHost);
    fixture.detectChanges();
    return fixture;
  };
  const hoursBox = (fixture: { nativeElement: HTMLElement }): HTMLInputElement =>
    fixture.nativeElement.querySelector<HTMLInputElement>('.wr-time-picker__input')!;

  const typeKeys = (fixture: ReturnType<typeof mount>, keys: string): void => {
    const box = hoursBox(fixture);
    box.value = '';
    for (const key of keys) {
      box.value += key;
      box.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
    }
  };

  it('takes a leading zero on a 12-hour clock as the start of 01–09, not as 12', () => {
    // A 12-hour clock has no hour 0, so the `0` was clamped to 1 and re-rendered as
    // `01` — and the `9` then landed after it, making `019`, which clamped to 12 AM.
    const fixture = mount();
    typeKeys(fixture, '09');

    expect(fixture.componentInstance.value()!.getHours()).toBe(9);
    expect(hoursBox(fixture).value).toBe('09');
  });

  it('puts the shown hour back when the box is left on a lone zero', () => {
    const fixture = mount();
    typeKeys(fixture, '0');
    expect(fixture.componentInstance.value()!.getHours()).toBe(10);

    hoursBox(fixture).dispatchEvent(new Event('blur'));
    fixture.detectChanges();

    expect(hoursBox(fixture).value).toBe('10');
  });
});

describe('WrTimePanel retyping a filled box', () => {
  const mount = (): HTMLInputElement => {
    TestBed.configureTestingModule({ providers: [provideWr(withDates())] });
    const fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-time-picker__input')!;
  };

  /** A press as the browser runs it: the caret lands after `focus`, before `click`. */
  const press = (box: HTMLInputElement): void => {
    box.dispatchEvent(new MouseEvent('mousedown', { bubbles: true }));
    box.focus();
    box.setSelectionRange(2, 2);
    box.click();
  };

  const selection = (box: HTMLInputElement): (number | null)[] => [box.selectionStart, box.selectionEnd];

  it('selects the number on the click that enters the box, and leaves the caret to the next', () => {
    const box = mount();

    press(box);
    expect(selection(box)).toEqual([0, 2]);

    press(box);
    expect(selection(box)).toEqual([2, 2]);
  });

  it('selects the number when the box is focused without a click', () => {
    const box = mount();
    box.setSelectionRange(2, 2);

    box.focus();

    expect(selection(box)).toEqual([0, 2]);
  });
});
