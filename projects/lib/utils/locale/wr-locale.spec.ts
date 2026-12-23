import { LOCALE_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WR_LIVE_LOCALE } from './live-locale';
import { wrIsLocaleTag, wrLocale } from './wr-locale';

describe('wrLocale', () => {
  afterEach(() => TestBed.resetTestingModule());

  const read = (): ReturnType<typeof wrLocale> => TestBed.runInInjectionContext(() => wrLocale());

  it('is LOCALE_ID without a live locale', () => {
    TestBed.configureTestingModule({ providers: [{ provide: LOCALE_ID, useValue: 'de-DE' }] });
    expect(read()()).toBe('de-DE');
  });

  it('follows the live locale while it is a tag, and holds LOCALE_ID while it is not', () => {
    const live = signal('ru');
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: 'de-DE' },
        { provide: WR_LIVE_LOCALE, useValue: live },
      ],
    });
    const locale = read();
    expect(locale()).toBe('ru');
    live.set('en_US');
    expect(locale()).toBe('de-DE');
    live.set('');
    expect(locale()).toBe('de-DE');
    live.set('es-MX');
    expect(locale()).toBe('es-MX');
  });

  it('tells a BCP 47 tag from a code of another shape', () => {
    expect(wrIsLocaleTag('zh-Hant-TW')).toBe(true);
    expect(wrIsLocaleTag('en_US')).toBe(false);
  });
});
