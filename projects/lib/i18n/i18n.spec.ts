import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';

import { type EnvironmentProviders, LOCALE_ID, type Provider } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { Observable } from 'rxjs';
import { of, throwError } from 'rxjs';

import { wrEn } from 'ngwr/i18n/en';
import { wrRu } from 'ngwr/i18n/ru';
import { wrZhTw } from 'ngwr/i18n/zh-TW';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrI18n, wrInterpolate } from './i18n';
import type { WrI18nCatalog } from './i18n-config';
import { provideWrI18n, provideWrI18nBaseCatalogs, provideWrI18nStaticLoader } from './provide-wr-i18n';
import { wrReadI18nText } from './util';

describe('wrInterpolate', () => {
  it('substitutes named placeholders, whitespace and all', () => {
    expect(wrInterpolate('Hello {{name}}', { name: 'Ada' })).toBe('Hello Ada');
    expect(wrInterpolate('Hello {{ name }}', { name: 'Ada' })).toBe('Hello Ada');
  });

  it('stringifies numbers and booleans rather than dropping them', () => {
    // `0` and `false` are the ones a truthiness check would silently eat, and
    // they are exactly what a validation message interpolates.
    expect(wrInterpolate('{{min}} or more', { min: 0 })).toBe('0 or more');
    expect(wrInterpolate('{{flag}}', { flag: false })).toBe('false');
  });

  it('resolves a missing, null or undefined param to an empty string', () => {
    expect(wrInterpolate('a{{nope}}b', { other: 1 })).toBe('ab');
    expect(wrInterpolate('a{{x}}b', { x: null })).toBe('ab');
    expect(wrInterpolate('a{{x}}b', { x: undefined })).toBe('ab');
  });

  it('prints a Date as a local short date, never quoted UTC JSON', () => {
    const date = new Date(2026, 0, 1);
    expect(wrInterpolate('Not before {{min}}', { min: date }, 'en-US')).toBe('Not before 1/1/26');
    expect(wrInterpolate('{{min}}', { min: new Date(NaN) })).toBe('');
  });

  it('joins an array with a comma and leaves its strings unquoted', () => {
    expect(wrInterpolate('{{x}}', { x: ['a', 'b', 3] })).toBe('a, b, 3');
  });

  it('prints an array that holds itself as empty instead of overflowing the stack', () => {
    const cycle: unknown[] = [];
    cycle.push(cycle);
    expect(wrInterpolate('Value {{x}}', { x: cycle })).toBe('Value ');
  });

  it('prints a long array that repeats itself, or one whose item throws, as empty in one pass', () => {
    let serialized = 0;
    const item = {
      toJSON: () => {
        serialized++;
        return 1;
      },
    };
    const cycle: unknown[] = Array.from({ length: 1000 }, () => item);
    for (let i = 0; i < 1000; i++) cycle.push(cycle);
    const throwing: unknown[] = ['a'];
    Object.defineProperty(throwing, 1, {
      get: () => {
        throw new Error('nope');
      },
      enumerable: true,
    });

    expect(wrInterpolate('{{x}}', { x: cycle })).toBe('');
    expect(serialized).toBeLessThanOrEqual(2000);
    expect(wrInterpolate('{{x}}', { x: throwing })).toBe('');
  });

  it('returns the template untouched when there are no params at all', () => {
    // Not the same as `{}`: a template with no params must survive verbatim so
    // a literal `{{x}}` in copy is not silently blanked.
    expect(wrInterpolate('keep {{x}}', undefined)).toBe('keep {{x}}');
    expect(wrInterpolate('drop {{x}}', {})).toBe('drop ');
  });

  it('replaces every occurrence, not just the first', () => {
    expect(wrInterpolate('{{a}}-{{a}}', { a: 'x' })).toBe('x-x');
  });

  it('accepts dots and dashes in a placeholder name', () => {
    expect(wrInterpolate('{{a.b}} {{c-d}}', { 'a.b': 1, 'c-d': 2 })).toBe('1 2');
  });
});

/** Every key in one catalog must exist in the other. */
const flatKeys = (o: Record<string, unknown>, prefix = ''): string[] =>
  Object.entries(o).flatMap(([k, v]) =>
    v !== null && typeof v === 'object' ? flatKeys(v as Record<string, unknown>, `${prefix}${k}.`) : [`${prefix}${k}`]
  );

describe('the shipped catalogs', () => {
  it('carry exactly the same keys in en and ru', () => {
    // A key added to one locale and forgotten in the other resolves to the key
    // ITSELF for those users — `t()` returns the key on a miss — so the UI
    // quietly starts announcing `datePicker.panel` instead of a sentence.
    const en = flatKeys(wrEn);
    const ru = flatKeys(wrRu);

    expect({ missingFromRu: en.filter(k => !ru.includes(k)), missingFromEn: ru.filter(k => !en.includes(k)) }).toEqual({
      missingFromRu: [],
      missingFromEn: [],
    });
  });
});

describe('WrI18n', () => {
  // `use()` writes the locale to `WrStorage`, and `initialLocale()` reads it
  // back — so without this every test after the first one starts in whatever
  // locale its predecessor left behind. jsdom's localStorage outlives TestBed.
  beforeEach(() => localStorage.clear());

  // The root catalog is loaded from an `effect`, and the loader is async even
  // when it is serving an object literal — so a test has to run change
  // detection and then let the microtask queue drain before reading anything.
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
  };

  const setup = async (): Promise<WrI18n> => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', 'ru'] }),
        provideWrI18nStaticLoader({
          en: { greeting: 'Hello {{name}}', nested: { deep: 'Deep EN' } },
          ru: { greeting: 'Привет, {{name}}', nested: { deep: 'Глубоко' } },
        }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    return i18n;
  };

  it('starts on the default locale', async () => {
    expect((await setup()).locale()).toBe('en');
  });

  it('resolves a dotted key through nested objects', async () => {
    expect((await setup()).t('nested.deep')).toBe('Deep EN');
  });

  it('interpolates params', async () => {
    expect((await setup()).t('greeting', { name: 'Ada' })).toBe('Hello Ada');
  });

  it('returns the key itself when it is missing — the signal callers test for', async () => {
    // `useI18nText` treats "translation === key" as missing and swaps in the
    // component's own fallback, so this return value is load-bearing.
    expect((await setup()).t('no.such.key')).toBe('no.such.key');
  });

  it('switches locale and re-resolves', async () => {
    const i18n = await setup();
    i18n.use('ru');
    await settle();
    expect(i18n.locale()).toBe('ru');
    expect(i18n.t('greeting', { name: 'Ада' })).toBe('Привет, Ада');
  });

  it('does not cache a failed load: the next use() retries it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let calls = 0;
    const load = (locale: string): Observable<WrI18nCatalog> => {
      calls++;
      return calls === 1 ? throwError(() => new Error('offline')) : of({ greeting: `hi ${locale}` });
    };
    TestBed.configureTestingModule({
      providers: [provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', 'ru'], loader: { load } })],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    expect(i18n.t('greeting')).toBe('greeting');

    // Reads alone never retry, so a failing loader cannot be hammered by a template.
    i18n.t('greeting');
    i18n.t('greeting');
    await settle();
    expect(calls).toBe(1);

    i18n.use('en');
    await settle();
    expect(i18n.t('greeting')).toBe('hi en');
  });

  it('does not start another load chain for a miss once the catalogs are in', async () => {
    const i18n = await setup();
    expect(i18n.t('absent.key')).toBe('absent.key');
    await settle();

    const all = vi.spyOn(Promise, 'all');
    i18n.t('absent.key');
    i18n.t('absent.key');

    expect(all).not.toHaveBeenCalled();
    all.mockRestore();
  });

  it('ignores a locale that is not on the whitelist', async () => {
    const i18n = await setup();
    i18n.use('de');
    expect(i18n.locale()).toBe('en');
  });

  it('exposes the configured locales', async () => {
    expect((await setup()).available()).toEqual(['en', 'ru']);
  });

  it('remembers the locale across service instances', async () => {
    const first = await setup();
    first.use('ru');
    TestBed.resetTestingModule();

    // A fresh injector, and it still comes up Russian — that persistence is the
    // point of `storageKey`, and the reason these tests clear storage.
    expect((await setup()).locale()).toBe('ru');
  });

  it('translate() is reactive to a locale change', async () => {
    const i18n = await setup();
    const greeting = i18n.translate('greeting', { name: 'Ada' });
    expect(greeting()).toBe('Hello Ada');

    i18n.use('ru');
    await settle();
    expect(greeting()).toBe('Привет, Ada');
  });
});

/**
 * Which locale wins.
 *
 * The library had three inputs and no stated order between them — `LOCALE_ID`,
 * `WR_DATE_LOCALE` and this service's own signal — and an audit found all three
 * disagreeing on one screen. The rule now: a subsystem's explicit option beats
 * the runtime locale beats `LOCALE_ID`, and `navigator.language` is not
 * consulted at all. These pin the two halves this service owns.
 */
describe('WrI18n plural forms', () => {
  beforeEach(() => localStorage.clear());

  const setup = async (): Promise<WrI18n> => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru', 'en'] }),
        provideWrI18nStaticLoader({
          ru: {
            files: {
              one: '{{count}} файл',
              few: '{{count}} файла',
              many: '{{count}} файлов',
              other: '{{count}} файла',
            },
            rows: { one: '{{count}} строка', other: '{{count}} строк' },
            nested: { deep: 'Глубоко' },
            title: 'Файлы',
          },
          en: { files: { one: '{{count}} file', other: '{{count}} files' } },
        }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    return i18n;
  };

  it('picks the Russian form of the count', async () => {
    const i18n = await setup();
    expect(i18n.t('files', { count: 1 })).toBe('1 файл');
    expect(i18n.t('files', { count: 2 })).toBe('2 файла');
    expect(i18n.t('files', { count: 5 })).toBe('5 файлов');
    expect(i18n.t('files', { count: 21 })).toBe('21 файл');
    expect(i18n.t('files', { count: 1.5 })).toBe('1.5 файла');
  });

  it('picks the English form of the count after a switch', async () => {
    const i18n = await setup();
    i18n.use('en');
    await Promise.resolve();
    await Promise.resolve();
    expect(i18n.t('files', { count: 1 })).toBe('1 file');
    expect(i18n.t('files', { count: 0 })).toBe('0 files');
    expect(i18n.t('files', { count: 5 })).toBe('5 files');
  });

  it('falls back to `other` when the catalog lacks the form', async () => {
    const i18n = await setup();
    expect(i18n.t('rows', { count: 1 })).toBe('1 строка');
    expect(i18n.t('rows', { count: 3 })).toBe('3 строк');
    expect(i18n.t('rows', { count: 7 })).toBe('7 строк');
  });

  it('leaves a plain string entry as it was, whatever the count', async () => {
    const i18n = await setup();
    expect(i18n.t('title', { count: 3 })).toBe('Файлы');
    expect(i18n.t('files.few', { count: 1 })).toBe('1 файла');
  });

  it('reads a count that arrives as a numeric string', async () => {
    const i18n = await setup();
    expect(i18n.t('files', { count: '2' })).toBe('2 файла');
  });

  it('still misses on an object entry with no count, or with no form to show', async () => {
    const i18n = await setup();
    expect(i18n.t('files')).toBe('files');
    expect(i18n.t('files', { count: 'two' })).toBe('files');
    expect(i18n.t('nested', { count: 2 })).toBe('nested');
  });
});

describe('WrI18n locale precedence', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => TestBed.resetTestingModule());

  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
  };

  it('seeds the default locale from LOCALE_ID when the app states no other', async () => {
    // The whole point: an app that has told Angular what locale it is should not
    // have to tell ngwr a second time, in a second vocabulary.
    TestBed.configureTestingModule({
      providers: [{ provide: LOCALE_ID, useValue: 'de-DE' }, provideWrI18n()],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    expect(i18n.locale()).toBe('de-DE');
  });

  it('lets an explicit defaultLocale beat LOCALE_ID', async () => {
    TestBed.configureTestingModule({
      providers: [{ provide: LOCALE_ID, useValue: 'de-DE' }, provideWrI18n({ defaultLocale: 'ru' })],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    expect(i18n.locale()).toBe('ru');
  });

  it('whitelists the default locale when no list was given', async () => {
    // `availableLocales` used to be a hardcoded `['en']`, so a service configured
    // with `defaultLocale: 'ru'` refused `use('ru')` — its own starting locale
    // was not one it would switch to.
    TestBed.configureTestingModule({
      providers: [provideWrI18n({ defaultLocale: 'ru' })],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    expect(i18n.available()).toEqual(['ru']);

    i18n.use('ru');
    expect(i18n.locale()).toBe('ru');
  });
});

/**
 * A catalog keyed by language answers an app running a full tag. Without this,
 * `ru` and `ru-RU` are unrelated strings and the miss is silent: `t()` returns
 * the key, `useI18nText` reads that as "missing", and a fully translated app
 * renders English fallbacks with nothing logged.
 */
describe('WrI18n locale chain', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => TestBed.resetTestingModule());

  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
  };

  const mount = async (locale: string, catalogs: Record<string, WrI18nCatalog>): Promise<WrI18n> => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: locale, availableLocales: [locale] }),
        provideWrI18nStaticLoader(catalogs),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    return i18n;
  };

  it('falls back from the region to the language', async () => {
    const i18n = await mount('ru-RU', { ru: { greeting: 'Привет' } });
    expect(i18n.t('greeting')).toBe('Привет');
  });

  it('walks a script subtag before the language', async () => {
    const i18n = await mount('zh-Hant-TW', { 'zh-Hant': { greeting: '你好' }, zh: { greeting: '你好吗' } });
    expect(i18n.t('greeting')).toBe('你好');
  });

  it('prefers the region catalog over the language one', async () => {
    const i18n = await mount('pt-BR', { 'pt-BR': { greeting: 'Oi' }, pt: { greeting: 'Olá' } });
    expect(i18n.t('greeting')).toBe('Oi');
  });

  it('fills a gap in the region catalog from the language one', async () => {
    const i18n = await mount('pt-BR', { 'pt-BR': { greeting: 'Oi' }, pt: { bye: 'Tchau' } });
    expect(i18n.t('bye')).toBe('Tchau');
  });

  it('does NOT extend a language into a region', async () => {
    // Truncation only. `en` reaching an `en-US` catalog would be a guess about
    // which region an unqualified language means, and there is no right answer.
    const i18n = await mount('ru', { 'ru-RU': { greeting: 'Привет' } });
    expect(i18n.t('greeting')).toBe('greeting');
  });

  it("chains the base catalogs too, which is how ngwr's own strings are found", async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru-RU', availableLocales: ['ru-RU'] }),
        provideWrI18nBaseCatalogs({ ru: wrRu }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    expect(i18n.t('select.noResults')).toBe('Ничего не найдено');
  });

  it('serves a catalog registered under a second tag, the alias the guide documents', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'zh-TW', availableLocales: ['zh-TW', 'zh-HK', 'zh-Hant', 'zh-Hant-MO'] }),
        provideWrI18nBaseCatalogs({ 'zh-TW': wrZhTw, 'zh-HK': wrZhTw, 'zh-Hant': wrZhTw }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    const traditional = i18n.t('select.noResults');
    expect(traditional).not.toBe('select.noResults');

    for (const tag of ['zh-HK', 'zh-Hant', 'zh-Hant-MO']) {
      i18n.use(tag);
      await settle();
      expect(i18n.locale(), tag).toBe(tag);
      expect(i18n.t('select.noResults'), tag).toBe(traditional);
    }
  });
});

/**
 * The trap every consumer walks into, and the lookup that gets them out of it.
 *
 * A loader REPLACES ngwr's catalog for a locale, so the obvious way to keep
 * ngwr's strings is `{ ...wrRu, ...yours }`. A spread is shallow: any top-level
 * namespace both sides define (`common`, `form`, `table`, … wrEn has
 * dozens) keeps only the keys of the side spread last, and the other side's
 * keys stop resolving with nothing logged. The base catalogs are walked PER KEY
 * after the loader's catalog misses, which is why they keep both halves.
 */
describe('WrI18n base catalogs under a namespace the app shares', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  /** The app's own Russian catalog — one key, in a namespace ngwr also owns. */
  const appRu: WrI18nCatalog = { common: { signOut: 'Выйти' } };

  const mount = async (providers: (Provider | EnvironmentProviders)[]): Promise<WrI18n> => {
    TestBed.configureTestingModule({ providers });
    const i18n = TestBed.inject(WrI18n);
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();
    return i18n;
  };

  it("fills a key the app catalog's same-named namespace lacks", async () => {
    const i18n = await mount([
      provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
      provideWrI18nBaseCatalogs({ ru: wrRu }),
      provideWrI18nStaticLoader({ ru: appRu }),
    ]);

    expect(i18n.t('common.signOut')).toBe('Выйти');
    expect(i18n.t('common.cancel')).toBe('Отмена');
    expect(TestBed.runInInjectionContext(() => wrReadI18nText('common.cancel', 'Cancel'))()).toBe('Отмена');
  });

  it('is what a spread merge cannot do: the later namespace replaces the earlier one whole', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const i18n = await mount([
      provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
      provideWrI18nStaticLoader({ ru: { ...wrRu, ...appRu } }),
    ]);

    expect(i18n.t('common.signOut')).toBe('Выйти');
    // The raw key, which is what a `wrT` read renders under the default handler…
    expect(i18n.t('common.cancel')).toBe('common.cancel');
    // …and a component reading the same key serves its English fallback.
    expect(TestBed.runInInjectionContext(() => wrReadI18nText('common.cancel', 'Cancel'))()).toBe('Cancel');
    // A namespace the app does not define is untouched — the loss is per namespace.
    expect(i18n.t('select.noResults')).toBe('Ничего не найдено');
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });
});

/**
 * `use()` cannot move `LOCALE_ID`, which is a constant, so what still reads it
 * stays. The service cannot fix that from inside; what it CAN do is stop being
 * silent about it. The failure it replaces is a screen of German labels beside
 * `1,234.5`.
 */
describe('WrI18n runtime-switch warning', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => {
    TestBed.resetTestingModule();
    vi.restoreAllMocks();
  });

  const mount = async (localeId: string, second = 'de-DE'): Promise<WrI18n> => {
    TestBed.configureTestingModule({
      providers: [
        { provide: LOCALE_ID, useValue: localeId },
        provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', second] }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    TestBed.tick();
    await Promise.resolve();
    return i18n;
  };

  it('names what a runtime switch cannot reach', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const i18n = await mount('en-US');

    i18n.use('de-DE');

    expect(warn).toHaveBeenCalledTimes(1);
    const message = String(warn.mock.calls[0][0]);
    expect(message).toContain('de-DE');
    expect(message).toContain('en-US');
    expect(message).toContain('LOCALE_ID');
    expect(message).toContain('so do wr-input-number and the wrNumber');
    expect(message).toContain("still format in 'en-US': wr-pagination");
  });

  it('says it once, not on every switch', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const i18n = await mount('en-US');

    i18n.use('de-DE');
    i18n.use('en');
    i18n.use('de-DE');

    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('stays quiet when the switch lands back on LOCALE_ID', async () => {
    // Nothing is out of step there, so there is nothing to report — and a
    // warning that fires when everything agrees is one people learn to ignore.
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const i18n = await mount('de-DE');

    i18n.use('de-DE');
    expect(warn).not.toHaveBeenCalled();
  });

  it('stays quiet when LOCALE_ID is a region of the new language', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const i18n = await mount('de-CH', 'de');

    i18n.use('de');
    expect(warn).not.toHaveBeenCalled();
  });
});

/**
 * What is left here is what only a walk of the SOURCE can answer: whether the
 * library asks for a key nobody ships, and whether it ships a key nobody asks
 * for. Key-set parity and empty values are `catalog-contract.ts`, which every
 * shipped catalog runs.
 */
describe('the shipped catalogs', () => {
  const keysOf = (node: unknown, prefix = ''): string[] =>
    Object.entries(node as Record<string, unknown>).flatMap(([key, value]) =>
      value !== null && typeof value === 'object' ? keysOf(value, `${prefix}${key}.`) : [`${prefix}${key}`]
    );

  it('carry every key the library actually asks for', () => {
    // Parity between the two catalogs says nothing about a key NEITHER of them
    // has. A miss is silent by design — `useI18nText` reads "translation === key"
    // as absent and serves the English fallback — so a Russian app renders
    // English and every other gate stays green. `imageCropper.window` and
    // `.keyHelp` reached `main` exactly that way.
    //
    // The first version of this gate matched the call with one regex whose
    // optional first-argument group was `[^,()]+`. That cannot cross a
    // parenthesis, so every `useI18nText(signal(null), 'key', …)` matched
    // NOTHING and its key went unchecked — five toast keys among them — and
    // `useI18nFormatter` was not in the alternation at all. Twenty of the
    // library's keys were invisible to a gate whose whole job was to see them,
    // and the `> 50` floor could not tell, because 150 clears it.
    //
    // So: find the call, take its argument list by matching parentheses, and
    // read the first dotted literal inside. Then assert every call yielded one,
    // which is what makes a future call shape fail loudly instead of quietly.
    //
    // Anchored on the workspace root walked up from `process.cwd()`, never on
    // `import.meta.url` — the builder bundles specs, and that URL points inside
    // the bundle. It is the trap that made the MCP suite compile the wrong
    // tsconfig in CI while passing locally.
    const root = ((): string => {
      let dir = process.cwd();
      for (;;) {
        if (existsSync(join(dir, 'pnpm-workspace.yaml')) && existsSync(join(dir, 'angular.json'))) return dir;
        const up = dirname(dir);
        if (up === dir) throw new Error(`no workspace root above ${process.cwd()}`);
        dir = up;
      }
    })();

    const sources: string[] = [];
    const walk = (dir: string): void => {
      for (const entry of readdirSync(dir, { withFileTypes: true })) {
        const full = join(dir, entry.name);
        if (entry.isDirectory()) {
          if (entry.name !== 'i18n' && entry.name !== 'node_modules') walk(full);
        } else if (entry.name.endsWith('.ts') && !entry.name.includes('.spec.')) {
          // Comments blanked, newlines kept so nothing shifts line for line. A
          // JSDoc `@example` spells calls that no code makes: `wr-meta`'s block
          // shows `i18n.t('home.title')`, and read raw that is a key the library
          // asks for and the catalog does not have — a red gate pointing at an
          // illustration. Same reason the api-docs extractor blanks before it
          // scans.
          sources.push(
            readFileSync(full, 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, c => c.replace(/[^\n]/g, ' '))
          );
        }
      }
    };
    walk(join(root, 'projects/lib'));
    // The one file in i18n/ that asks the catalog for keys of its own.
    sources.push(
      readFileSync(join(root, 'projects/lib/i18n/http-error.ts'), 'utf8').replace(/\/\*[\s\S]*?\*\/|\/\/[^\n]*/g, c =>
        c.replace(/[^\n]/g, ' ')
      )
    );

    /** The text between a call's opening paren and its matching close. */
    const argsAt = (text: string, from: number): string => {
      let depth = 1;
      let i = from;
      while (i < text.length && depth > 0) {
        const c = text[i++];
        if (c === '(') depth++;
        else if (c === ')') depth--;
      }
      return text.slice(from, i - 1);
    };

    const asked = new Set<string>();
    // Prefixes reached by a template literal — `t(`validation.${key}`)` — where
    // the leaf is a runtime value and no literal key exists to find. The subtree
    // under one of these counts as read.
    const askedPrefixes = new Set<string>();
    let calls = 0;
    let keyless = 0;
    for (const text of sources) {
      for (const m of text.matchAll(/\b(?:useI18nText|wrReadI18nText|useI18nFormatter)\s*\(/g)) {
        calls++;
        const key = /'(\w+(?:\.\w+)+)'/.exec(argsAt(text, m.index + m[0].length));
        if (key) asked.add(key[1]);
        else keyless++;
      }
      // A direct `i18n.t('some.key')`, which the three helpers above are built
      // on and which four components call straight. Not counted toward `calls`:
      // `.t(` also matches unrelated members, so a miss here is not evidence of
      // a call shape going unread the way it is for the helpers.
      for (const m of text.matchAll(/\.t\s*\(\s*'(\w+(?:\.\w+)+)'/g)) asked.add(m[1]);
      for (const m of text.matchAll(/`(\w+(?:\.\w+)*\.)\$\{/g)) askedPrefixes.add(m[1]);
    }

    // Every call must have produced a key. A call shape this cannot read is the
    // failure mode that made the previous version useless, so it fails here
    // rather than shrinking the set it checks.
    expect(keyless, 'i18n calls whose key this spec could not read').toBe(0);
    // A floor, so a walk that matched nothing cannot pass.
    expect(calls).toBeGreaterThan(150);

    // The dotted-key assumption the matcher rests on.
    expect(keysOf(wrEn).filter(key => !key.includes('.'))).toEqual([]);

    const have = new Set(keysOf(wrEn));
    // ngwr reads `validation.*` from the APP's catalog and ships none of it.
    const appOwned = (key: string): boolean => key.startsWith('validation.');
    expect([...have].filter(appOwned), 'validation copy shipped in an ngwr catalog').toEqual([]);
    expect([...asked].filter(key => !have.has(key) && !appOwned(key)).sort()).toEqual([]);

    // And the inverse, which is the half that was missing. A shipped key nothing
    // reads is not a translation — it is a promise to a consumer that their
    // override will do something, and it will not. The v14 pagination work left
    // `pagination.of` exactly there: the component stopped assembling the range
    // around it and read one whole `pagination.range` template instead, so every
    // consumer catalog that had translated `of` silently reverted to English
    // with nothing said. Same reasoning as `check:tokens` for a `--wr-*` nobody
    // paints with, and the same escape hatch: a key kept on purpose goes in the
    // list below WITH the reason, so the decision is made out loud rather than
    // by omission.
    // A catalog key is public API in its own right — a consumer may write
    // `{{ 'common.save' | wrT }}` for a string the library itself never renders
    // — so "unread" is not automatically a defect. What is a defect is a key the
    // library USED to read and quietly stopped, because the consumer override
    // that used to work now does nothing and nothing says so.
    //
    // Every entry below was checked against `git log -S`: all of them have been
    // unread since `ngwr/i18n` first shipped, so none is an abandonment. They
    // are the vocabulary half, and they stay.
    const KEPT_UNREAD: ReadonlyMap<string, string> = new Map<string, string>([
      ['common.add', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.back', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.cancel', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.clear', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.close', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.confirm', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.delete', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.edit', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.loading', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.next', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.of', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.ok', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.previous', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.remove', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.save', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.search', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.select', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.today', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.tomorrow', 'shared vocabulary offered to consumers; no component renders it'],
      ['common.yesterday', 'shared vocabulary offered to consumers; no component renders it'],
      ['date.months.jan', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.feb', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.mar', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.apr', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.may', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.jun', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.jul', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.aug', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.sep', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.oct', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.nov', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      ['date.months.dec', 'adapters take month names from Intl; kept for a consumer rendering its own calendar'],
      [
        'pagination.pageOf',
        'compact mode renders `pagination.compact`; this long form has been unread since it shipped',
      ],
    ]);

    const reached = (key: string): boolean =>
      asked.has(key) || [...askedPrefixes].some(prefix => key.startsWith(prefix));

    const unread = [...have].filter(key => !reached(key) && !KEPT_UNREAD.has(key)).sort();
    expect(unread, 'catalog keys nothing in the library reads').toEqual([]);
  });
});
