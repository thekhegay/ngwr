/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { LOCALE_ID, Service, type Signal, computed, effect, inject, isDevMode, signal } from '@angular/core';

import { type Observable, firstValueFrom } from 'rxjs';

import { WrStorage } from 'ngwr/storage';
import { wrIsLocaleOf } from 'ngwr/utils';

import { WR_I18N_BASE_CATALOGS } from './i18n-base-catalogs';
import { WR_I18N_CONFIG, type WrI18nCatalog, type WrI18nParams, type WrI18nTranslateOptions } from './i18n-config';
import { WR_I18N_LOADER } from './i18n-loader';

/** Cache key shape: `<locale>::<scope|''>`. @internal */
function cacheKey(locale: string, scope: string | null): string {
  return `${locale}::${scope ?? ''}`;
}

/**
 * A locale and every prefix under it, longest first: `'zh-Hant-TW'` gives `['zh-Hant-TW', 'zh-Hant', 'zh']`.
 *
 * Every lookup and every load walks this, so a catalog registered as `ru`
 * answers an app running `ru-RU`. Without it the two spellings are unrelated
 * strings, and the miss is silent — `t()` returns the key, `useI18nText` reads
 * that as "missing" and serves the English fallback, so a fully translated app
 * renders English with nothing logged. It only ever truncates: an `en` lookup
 * never reaches an `en-US` catalog, because a language is not a region.
 *
 * @internal
 */
function localeChain(locale: string): readonly string[] {
  const chain = [locale];
  for (let dash = locale.lastIndexOf('-'); dash > 0; dash = locale.lastIndexOf('-', dash - 1)) {
    chain.push(locale.slice(0, dash));
  }
  return chain;
}

/**
 * Walk a dotted path through a catalog tree. Returns string | null.
 *
 * A path that ends on an object is an entry with a form per plural category
 * when `count` is a number or a numeric string: the form of that count in
 * `locale`, or `other`.
 *
 * @internal
 */
function walk(cat: WrI18nCatalog | null, key: string, count?: unknown, locale?: string): string | null {
  if (!cat) return null;
  let node: string | WrI18nCatalog | undefined = cat;
  for (const part of key.split('.')) {
    if (node === undefined || typeof node === 'string') return null;
    node = node[part];
  }
  if (typeof node === 'string') return node;
  // A count read from an input or a route param arrives as a string.
  const n = typeof count === 'string' && count.trim() !== '' ? Number(count) : count;
  if (node === undefined || typeof n !== 'number' || Number.isNaN(n)) return null;
  const form = node[pluralCategory(n, locale)];
  if (typeof form === 'string') return form;
  const other = node['other'];
  return typeof other === 'string' ? other : null;
}

const pluralRules = new Map<string, Intl.PluralRules | null>();

/** The CLDR plural category of `count` in `locale`; `other` where the locale has no rules. */
function pluralCategory(count: number, locale = ''): string {
  let rules = pluralRules.get(locale);
  if (rules === undefined) {
    try {
      rules = new Intl.PluralRules(locale || undefined);
    } catch {
      rules = null;
    }
    pluralRules.set(locale, rules);
  }
  return rules?.select(count) ?? 'other';
}

/** A param as text: a `Date` as the short local date, an array joined, anything else as JSON. */
function interpolateValue(v: unknown, locale: string | undefined, nested = false): string {
  if (v === undefined || v === null) return '';
  if (typeof v === 'string') return v;
  if (typeof v === 'number' || typeof v === 'boolean') return String(v);
  if (v instanceof Date) return shortDate(v, locale);
  if (Array.isArray(v) && !nested) {
    try {
      // One pass that throws on a cycle or a throwing getter, before any item is printed.
      JSON.stringify(v);
      return v.map(item => interpolateValue(item, locale, true)).join(', ');
    } catch {
      return '';
    }
  }
  try {
    return JSON.stringify(v);
  } catch {
    return '';
  }
}

function shortDate(date: Date, locale: string | undefined): string {
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat(locale, { dateStyle: 'short' }).format(date);
  } catch {
    const pad = (n: number, length = 2): string => String(n).padStart(length, '0');
    return `${pad(date.getFullYear(), 4)}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  }
}

/**
 * `{{name}}` interpolation. Missing params resolve to `''`. Exported so
 * helpers in `util.ts` can interpolate the fallback template when no
 * `WrI18n` provider is wired up.
 *
 * @internal
 */
export function wrInterpolate(template: string, params: WrI18nParams | undefined, locale?: string): string {
  if (!params) return template;
  return template.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (_match, name: string) => {
    const v = params[name];
    if (v === undefined || v === null) return '';
    return interpolateValue(v, locale);
  });
}

/**
 * Reactive i18n service. Holds:
 *
 * - the active locale as a `Signal<string>`
 * - per-`(locale, scope)` catalogs in a `Map` (loaded once, then cached)
 * - a per-locale signal counter so every `translate()` reading the signal
 *   re-evaluates the moment a new catalog finishes loading
 *
 * Translations are looked up scope-first then root, per locale, and the locale
 * itself is tried as the full tag before the bare language underneath it — so
 * an app running `ru-RU` resolves against a catalog registered as `ru`, and a
 * regional catalog is never shadowed by a scope in the base language. For an
 * app that spells its locale one way, which is every app that existed before
 * the chain, the order is exactly what it always was.
 *
 * ## Which locale wins
 *
 * ngwr has three locale inputs and they used to be three unrelated answers — an
 * app that set `LOCALE_ID: 'ru-RU'` correctly still rendered an English
 * calendar, because the date token defaulted to `navigator.language`. The
 * precedence is now stated, highest first:
 *
 * 1. **A subsystem's own explicit option.** `withDates({ locale })` pins
 *    dates; `provideWrI18n({ defaultLocale })` pins the catalog. The most
 *    specific statement wins, because it can only have been deliberate.
 * 2. **`WrI18n.locale()` — the runtime value.** The only one of the three that
 *    can change without a reload, so it is what a language switcher writes.
 *    With `provideWrI18n()` in the app, dates are written in it.
 * 3. **`LOCALE_ID`.** Angular's app-wide constant, and the seed for both of the
 *    above when neither was given. One statement, one answer.
 * 4. `'en-US'`, which is what `LOCALE_ID` itself falls back to.
 *
 * `navigator.language` is deliberately NOT in that list. It is the browser's
 * preference, not the application's, and reading it made prerendered output and
 * the hydrated page disagree.
 *
 * **What a runtime switch reaches, and what it does not.** `use()` repaints
 * every catalog string, and every date: the date adapter, and so
 * `wr-calendar`, `wr-date-picker`, `wrDate` and `wr-date-stamp`, formats in
 * this locale unless `withDates({ locale })` pinned another. `wr-input-number`
 * and the `wrNumber`, `wrBytes`, `wrDuration`, `wrRelativeTime`, `wrList` and
 * `wrPlural` pipes follow too, through `wrLocale()`. `use()` does not move
 * `LOCALE_ID`, which is a constant, so what still reads it stays where it was:
 * `wr-pagination`, `wr-badge`, `wr-statistic`, the counters, `wr-file-upload`
 * and the charts. `use()` says so once in dev mode.
 *
 * @example
 * ```ts
 * const i18n = inject(WrI18n);
 * i18n.use('ru');                                  // switch locale
 * i18n.t('cart.checkout');                         // → 'Оформить заказ'
 * i18n.t('greeting', { name: 'Ada' });             // → 'Hello, Ada!'
 * i18n.t('files', { count: 2 });                   // → '2 файла', from { one, few, many, other }
 * i18n.t(`types.${type}`, undefined, { fallback: type }); // → type, when no key
 *
 * effect(() => console.log(i18n.translate('hi')())); // re-runs on locale change
 * ```
 *
 * @see https://ngwr.dev/reference/services/i18n
 */
@Service()
export class WrI18n {
  private readonly config = inject(WR_I18N_CONFIG);
  private readonly loader = inject(WR_I18N_LOADER);
  private readonly storage = inject(WrStorage);

  /**
   * Angular's own locale. Read for the dev-mode drift warning only — the
   * resolved default already folded it in through `WR_I18N_CONFIG`. @internal
   */
  private readonly localeId = inject(LOCALE_ID);

  /**
   * Catalogs registered via `provideWrI18nBaseCatalogs()` — the floor under the
   * loader's own catalogs, so ngwr's built-in strings survive an app that only
   * ships its own keys. @internal
   */
  private readonly baseCatalogs = inject(WR_I18N_BASE_CATALOGS, { optional: true }) ?? [];

  /** Per-(locale,scope) catalogs, populated by `loadCatalog`. @internal */
  private readonly catalogs = new Map<string, WrI18nCatalog>();

  /** Bumped after each catalog write so reactive translates recompute. @internal */
  private readonly revision = signal(0);

  /** In-flight load promises — dedupes parallel `t()` callers. @internal */
  private readonly inflight = new Map<string, Promise<WrI18nCatalog>>();

  /** Keys whose last load failed: `t()` does not retry them, `use()` and `registerScope()` do. @internal */
  private readonly failed = new Set<string>();

  /** Registered scopes — auto-loaded whenever the locale changes. @internal */
  private readonly scopes = new Set<string>();

  /** Active locale. Writes go through `use()` so storage stays in sync. */
  private readonly localeState = signal<string>(this.initialLocale());
  readonly locale: Signal<string> = this.localeState.asReadonly();

  constructor() {
    // Eagerly load the root catalog + every registered scope for the
    // current locale. Subsequent locale changes refire the same effect.
    effect(() => {
      const lc = this.localeState();
      void this.loadChain(lc, null);
      for (const sc of this.scopes) void this.loadChain(lc, sc);
    });
  }

  // Locale

  /**
   * Switch active locale. Ignored when not whitelisted.
   *
   * See the class docs for what a runtime switch cannot reach. The
   * dev-mode warning below is the whole reporting of that limit; without it the
   * failure is a screen showing German labels beside `1,234.5`, with nothing
   * anywhere saying why.
   */
  use(locale: string): void {
    if (!this.config.availableLocales.includes(locale)) return;
    const previous = this.localeState();
    this.localeState.set(locale);
    if (this.config.storageKey) this.storage.set(this.config.storageKey, locale);
    void this.loadChain(locale, null);
    for (const sc of this.scopes) void this.loadChain(locale, sc);
    if (isDevMode() && previous !== locale) this.warnOnLocaleIdDrift(locale);
  }

  /** Available locales — pass-through from config. */
  available(): readonly string[] {
    return this.config.availableLocales;
  }

  // Scopes

  /**
   * Register a scope so its catalog loads alongside the root one. Idempotent.
   * Returns a promise resolving once the current locale's scope catalog is in
   * the cache — handy for feature `canActivate` guards.
   */
  registerScope(scope: string): Promise<WrI18nCatalog> {
    this.scopes.add(scope);
    const lc = this.localeState();
    // Resolve on the exact tag: the promise is what a `canActivate` waits on,
    // and the base-language catalog is only ever a fallback under it.
    const exact = this.loadCatalog(lc, scope);
    void this.loadChain(lc, scope);
    return exact;
  }

  // Translate

  /**
   * Eager translate — returns the current value or the missing-handler
   * fallback. Does NOT auto-load missing catalogs; combine with the
   * reactive `translate(...)` if you want load-on-demand.
   *
   * The third argument is a scope, or `{ scope, fallback }`. With a `fallback`
   * a missing key returns it as is, not interpolated, and `missingHandler` is
   * not called: for a key built from a server value that may have no
   * translation.
   *
   * An entry may be an object of plural categories (`one`, `few`, `many`,
   * `other`, and `zero` / `two` where the language has them). With a numeric
   * `count` param the call picks the form of that count in the active locale
   * through `Intl.PluralRules`, and `other` when the catalog lacks that form.
   */
  t(key: string, params?: WrI18nParams, scopeOrOptions?: string | WrI18nTranslateOptions): string {
    // Read revision so callers inside computed/effect re-run on updates.
    this.revision();
    const lc = this.localeState();
    const options = typeof scopeOrOptions === 'string' ? { scope: scopeOrOptions } : scopeOrOptions;
    const scope = options?.scope;

    const chain = localeChain(lc);
    const count = params?.['count'];
    let hit: string | null = null;
    for (const candidate of chain) {
      if (scope) hit = walk(this.catalogs.get(cacheKey(candidate, scope)) ?? null, key, count, lc);
      hit ??= walk(this.catalogs.get(cacheKey(candidate, null)) ?? null, key, count, lc);
      if (hit !== null) break;
    }
    // Base catalogs are the floor: consulted only once the loader's own catalogs
    // have missed, so an app's keys always win, but ngwr's built-in strings are
    // still there when the app's catalog doesn't carry them.
    hit ??= this.walkBase(chain, key, count);

    if (hit === null) {
      // Fire a background load so a future read can resolve it.
      if (!this.chainHandled(chain, scope ?? null)) void this.loadChain(lc, scope ?? null, true);
      return options?.fallback ?? this.config.missingHandler(key, lc);
    }
    return wrInterpolate(hit, params, lc);
  }

  /** Reactive translate — re-evaluates on locale or catalog updates. */
  translate(key: string, params?: WrI18nParams, scopeOrOptions?: string | WrI18nTranslateOptions): Signal<string> {
    return computed(() => this.t(key, params, scopeOrOptions));
  }

  // Internals

  /**
   * Look a key up in the registered base catalogs, later contributions first so
   * a feature can shadow an earlier one.
   */
  private walkBase(chain: readonly string[], key: string, count?: unknown): string | null {
    for (const locale of chain) {
      for (let i = this.baseCatalogs.length - 1; i >= 0; i--) {
        const hit = walk(this.baseCatalogs[i][locale] ?? null, key, count, chain[0]);
        if (hit !== null) return hit;
      }
    }
    return null;
  }

  private initialLocale(): string {
    if (this.config.storageKey) {
      const saved = this.storage.get<string>(this.config.storageKey);
      if (saved && this.config.availableLocales.includes(saved)) return saved;
    }
    return this.config.defaultLocale;
  }

  /**
   * Load a `(locale, scope)` catalog and, when the locale carries a region, the
   * bare-language one under it. Both go in the cache; `t()` reads them in that
   * order.
   */
  private loadChain(locale: string, scope: string | null, auto = false): Promise<unknown> {
    return Promise.all(localeChain(locale).map(candidate => this.loadCatalog(candidate, scope, auto)));
  }

  /** Every catalog of the chain is cached, loading, or failed: another `loadChain` would only allocate. */
  private chainHandled(chain: readonly string[], scope: string | null): boolean {
    return chain.every(candidate => {
      const ck = cacheKey(candidate, scope);
      return this.catalogs.has(ck) || this.failed.has(ck) || this.inflight.has(ck);
    });
  }

  /** One warning per service, not one per switch. @internal */
  private warnedLocaleIdDrift = false;

  /**
   * Say once, in dev, what a runtime switch did not move.
   *
   * The mismatch is otherwise invisible in the way that costs the most time:
   * most of the screen changes, which reads as "the switch worked", and the
   * numbers that did not are still correct-looking output in the old locale.
   * Silent when the new locale IS `LOCALE_ID`, or its language, because then
   * nothing is out of step and a warning that fires when everything agrees is
   * one people learn to ignore. Production builds drop the call entirely via
   * `isDevMode()` tree-shaking.
   */
  private warnOnLocaleIdDrift(locale: string): void {
    if (this.warnedLocaleIdDrift || locale === this.localeId || wrIsLocaleOf(this.localeId, locale)) return;
    this.warnedLocaleIdDrift = true;
    // eslint-disable-next-line no-console -- dev-mode validation
    console.warn(
      `[NGWR] WrI18n.use('${locale}') switched the catalog, but LOCALE_ID is still '${this.localeId}'. ` +
        `Dates follow the switch, unless withDates({ locale }) pinned them, and so do wr-input-number and ` +
        `the wrNumber, wrBytes, wrDuration, wrRelativeTime, wrList and wrPlural pipes. These still format in ` +
        `'${this.localeId}': wr-pagination, wr-badge, wr-statistic, the counters, wr-file-upload and ` +
        `the charts. LOCALE_ID is an Angular constant: reload the app with a new one to move those.`
    );
  }

  private loadCatalog(locale: string, scope: string | null, auto = false): Promise<WrI18nCatalog> {
    const ck = cacheKey(locale, scope);
    const cached = this.catalogs.get(ck);
    if (cached) return Promise.resolve(cached);
    if (auto && this.failed.has(ck)) return Promise.resolve({});

    const pending = this.inflight.get(ck);
    if (pending) return pending;

    const stream: Observable<WrI18nCatalog> = this.loader.load(locale, scope);
    const promise = firstValueFrom(stream)
      .then(catalog => {
        this.failed.delete(ck);
        this.catalogs.set(ck, catalog);
        this.revision.update(v => v + 1);
        return catalog;
      })
      .catch((err: unknown) => {
        // eslint-disable-next-line no-console -- intentional diagnostic for missing catalog
        console.warn(`[ngwr/i18n] failed to load (${locale}, ${scope ?? 'root'})`, err);
        this.failed.add(ck);
        const empty: WrI18nCatalog = {};
        return empty;
      })
      .finally(() => {
        this.inflight.delete(ck);
      });

    this.inflight.set(ck, promise);
    return promise;
  }
}
