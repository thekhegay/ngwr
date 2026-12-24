import { Component, LOCALE_ID, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrI18n, provideWrI18n } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrBytes } from './bytes';
import { WrDuration } from './duration';
import { WrList } from './list';
import { WrNumber } from './number';
import { WrPlural } from './plural';
import { WrRelativeTime } from './relative-time';

const NAMES = ['Ada', 'Alan'];
const FORMS = { one: 'item', other: 'items' };
const THEN = Date.UTC(2026, 10, 12, 11, 55);

@Component({
  imports: [WrNumber, WrBytes, WrDuration, WrRelativeTime, WrList, WrPlural],
  template: `<p>{{ 1234.5 | wrNumber }}</p>
    <p>{{ 1536 | wrBytes }}</p>
    <p>{{ 5400000 | wrDuration: 'units' }}</p>
    <p>{{ then | wrRelativeTime }}</p>
    <p>{{ names | wrList }}</p>
    <p>{{ 1234 | wrPlural: forms }}</p>
    <p>{{ 1234 | wrPlural: forms : { locale: 'de' } }}</p>
    <span>{{ pass() }}</span>`,
})
class Host {
  readonly then = THEN;
  readonly names = NAMES;
  readonly forms = FORMS;
  readonly pass = signal(0);
}

describe('the pipes and the interface language', () => {
  beforeEach(() => {
    localStorage.clear();
    vi.spyOn(Date, 'now').mockReturnValue(THEN + 5 * 60_000);
  });
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  const i18n = (locales: readonly string[]): ReturnType<typeof provideWrI18n> =>
    provideWrI18n({ defaultLocale: locales[0], availableLocales: locales, storageKey: null });

  const texts = (fixture: ComponentFixture<Host>): string[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('p')].map(p => p.textContent ?? '');

  const ENGLISH = ['1,234.5', '1.5 kB', '1 hr 30 min', '5 minutes ago', 'Ada and Alan', '1,234 items', '1.234 items'];

  it('print again after use()', async () => {
    TestBed.configureTestingModule({ providers: [i18n(['en', 'ru'])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const english = texts(fixture);
    expect(english).toEqual(ENGLISH);

    // No `detectChanges()`: the signal the pipes read schedules the pass.
    TestBed.inject(WrI18n).use('ru');
    await fixture.whenStable();

    const russian = texts(fixture);
    expect(russian.slice(0, 6)).toEqual([
      '1\u00a0234,5',
      '1,5 кБ',
      '1 ч 30 мин',
      '5 минут назад',
      'Ada и Alan',
      '1\u00a0234 items',
    ]);
    // `options.locale` still wins.
    expect(russian[6]).toBe('1.234 items');
  });

  it('do not format again on a pass with nothing new', async () => {
    TestBed.configureTestingModule({ providers: [i18n(['en'])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();

    const spies = [
      vi.spyOn(Intl.NumberFormat.prototype as unknown as { readonly format: unknown }, 'format', 'get'),
      vi.spyOn(Intl.NumberFormat.prototype, 'formatToParts'),
      vi.spyOn(Intl.ListFormat.prototype, 'format'),
      vi.spyOn(Intl.PluralRules.prototype, 'select'),
      vi.spyOn(Intl.RelativeTimeFormat.prototype, 'format'),
    ];
    vi.mocked(Date.now).mockReturnValue(THEN + 60 * 60_000);
    // A signal the template reads: `markForCheck()` from outside would skip this view.
    fixture.componentInstance.pass.set(1);
    await fixture.whenStable();
    expect((fixture.nativeElement as HTMLElement).querySelector('span')!.textContent).toBe('1');

    for (const spy of spies) expect(spy).not.toHaveBeenCalled();
    // The relative time does not tick.
    expect(texts(fixture)).toEqual(ENGLISH);
  });

  it('keep the region of LOCALE_ID under an interface in its language', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'es-MX' }, i18n(['es'])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(texts(fixture)[0]).toBe('1,234.5');
  });

  it('follow LOCALE_ID while the interface language is not a locale tag', async () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'de-DE' }, i18n(['en_US'])] });
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    expect(texts(fixture)[0]).toBe('1.234,5');
  });
});
