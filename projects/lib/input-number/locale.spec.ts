import { Component, LOCALE_ID, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrI18n, provideWrI18n } from 'ngwr/i18n';
import { WrInputNumber } from 'ngwr/input-number';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

@Component({
  imports: [WrInputNumber],
  template: `<wr-input-number [(value)]="value" (valueChange)="changes.push($event)" (touch)="touched = touched + 1" />
    <wr-input-number mode="decimal" [(value)]="amount" [decimals]="2" />`,
})
class Host {
  readonly value = signal<number | null>(null);
  readonly amount = signal<string | null>('1234.5');
  readonly changes: unknown[] = [];
  touched = 0;
}

describe('WrInputNumber and the interface language', () => {
  let fixture: ComponentFixture<Host>;

  beforeEach(() => localStorage.clear());
  afterEach(() => TestBed.resetTestingModule());

  const i18n = (locales: readonly string[]): ReturnType<typeof provideWrI18n> =>
    provideWrI18n({ defaultLocale: locales[0], availableLocales: locales, storageKey: null });

  const mount = async (providers: unknown[]): Promise<Host> => {
    TestBed.configureTestingModule({ providers: providers as never[] });
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    return fixture.componentInstance;
  };

  const field = (at = 0): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLInputElement>('input')[at];

  const type = async (text: string, at = 0): Promise<void> => {
    field(at).dispatchEvent(new Event('focus'));
    field(at).value = text;
    field(at).dispatchEvent(new Event('input'));
    await fixture.whenStable();
  };

  const blur = async (at = 0): Promise<void> => {
    field(at).dispatchEvent(new Event('blur'));
    await fixture.whenStable();
  };

  const use = async (locale: string): Promise<void> => {
    // No `detectChanges()`: the signal the field reads schedules the pass.
    TestBed.inject(WrI18n).use(locale);
    await fixture.whenStable();
  };

  it.each([
    ['99,99', 99.99, '99,99'],
    ['99.99', 99.99, '99,99'],
    ['1,500', 1.5, '1,5'],
  ])('reads %s in Russian, with no LOCALE_ID', async (typed, value, printed) => {
    const host = await mount([i18n(['ru', 'en'])]);
    await type(typed);
    expect(host.value()).toBe(value);
    await blur();
    expect(field().value).toBe(printed);
  });

  it('prints again after use(), and neither writes nor emits', async () => {
    const host = await mount([i18n(['ru', 'en'])]);
    await type('99,99');
    await blur();
    const changes = host.changes.length;
    const touched = host.touched;

    await use('en');
    expect(field().value).toBe('99.99');
    expect(host.value()).toBe(99.99);
    expect(host.changes.length).toBe(changes);
    expect(host.touched).toBe(touched);
  });

  it('keeps the text of a focused field until blur', async () => {
    const host = await mount([i18n(['ru', 'en'])]);
    await type('99,99');

    await use('en');
    expect(field().value).toBe('99,99');
    expect(host.value()).toBe(99.99);

    await blur();
    expect(field().value).toBe('99.99');
    expect(host.value()).toBe(99.99);
  });

  it('reads on in the locale of the text while the field is focused', async () => {
    const host = await mount([i18n(['en', 'de'])]);
    await type('1.23');

    await use('de');
    await type('1.234');
    expect(host.value()).toBe(1.234);

    await blur();
    expect(field().value).toBe('1,234');
    await type('1.234');
    expect(host.value()).toBe(1234);
  });

  it('reads an empty field in the language it was switched to', async () => {
    const host = await mount([i18n(['en', 'de'])]);
    await type('1.5');
    await type('');
    await blur();
    expect(host.value()).toBeNull();

    await use('de');
    await type('1,234');
    expect(host.value()).toBe(1.234);
  });

  it('follows the switch in decimal mode', async () => {
    const host = await mount([i18n(['en', 'ru'])]);
    expect(field(1).value).toBe('1,234.50');

    await use('ru');
    expect(field(1).value).toBe('1\u00a0234,50');
    expect(host.amount()).toBe('1234.5');

    await type('1,500', 1);
    expect(host.amount()).toBe('1.50');
  });

  it('follows LOCALE_ID without provideWrI18n()', async () => {
    const host = await mount([{ provide: LOCALE_ID, useValue: 'de-DE' }]);
    await type('1.234,5');
    expect(host.value()).toBe(1234.5);
    await blur();
    expect(field().value).toBe('1.234,5');
  });

  it('keeps the region of LOCALE_ID under an interface in its language', async () => {
    const host = await mount([{ provide: LOCALE_ID, useValue: 'de-CH' }, i18n(['de', 'fr'])]);
    await type('1.500');
    expect(host.value()).toBe(1.5);
    await blur();
    expect(field().value).toBe('1.5');
    await use('fr');
    expect(field().value).toBe('1,5');
  });

  it('holds LOCALE_ID while the interface language is not a locale tag', async () => {
    const host = await mount([{ provide: LOCALE_ID, useValue: 'de-DE' }, i18n(['en_US'])]);
    await type('1.234,5');
    expect(host.value()).toBe(1234.5);
    await blur();
    expect(field().value).toBe('1.234,5');
  });
});
