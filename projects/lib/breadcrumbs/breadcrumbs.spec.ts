import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrBreadcrumbs } from './breadcrumbs';
import { WrBreadcrumbsItem } from './breadcrumbs-item';

@Component({
  imports: [WrBreadcrumbs, WrBreadcrumbsItem],
  template: `
    <wr-breadcrumbs [separator]="separator()" [ariaLabel]="ariaLabel()">
      <wr-breadcrumbs-item href="/">Home</wr-breadcrumbs-item>
      <wr-breadcrumbs-item href="/docs" [external]="external()">Docs</wr-breadcrumbs-item>
      <wr-breadcrumbs-item>Breadcrumbs</wr-breadcrumbs-item>
    </wr-breadcrumbs>
  `,
})
class Host {
  readonly separator = signal('/');
  readonly ariaLabel = signal('Breadcrumbs');
  readonly external = signal(false);
}

@Component({
  imports: [WrBreadcrumbs, WrBreadcrumbsItem],
  template: `
    <wr-breadcrumbs>
      <wr-breadcrumbs-item routerLink="/" icon="home">Home</wr-breadcrumbs-item>
      <wr-breadcrumbs-item [routerLink]="['/reference', 'components']">Components</wr-breadcrumbs-item>
      <wr-breadcrumbs-item>Breadcrumbs</wr-breadcrumbs-item>
    </wr-breadcrumbs>
  `,
})
class RouterHost {}

/**
 * The trail is a `nav` whose LAST entry is the current page: a link for every
 * step behind you, plain text with `aria-current="page"` for where you are.
 *
 * Every test here reads the projected text, and that is deliberate. A default
 * `<ng-content />` placed in more than one `@if` branch projects into only ONE
 * of them — the last in static order — and the others render empty, with no
 * template error and nothing in the console. This component has been broken
 * that way before, and an empty crumb is invisible in a screenshot too.
 */
describe('WrBreadcrumbs', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const nav = (): HTMLElement => root().querySelector<HTMLElement>('nav')!;
  const crumbs = (): HTMLAnchorElement[] => [...root().querySelectorAll<HTMLAnchorElement>('wr-breadcrumbs-item a')];
  const texts = (): string[] => crumbs().map(c => c.textContent.trim());

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the text of EVERY crumb, linked and unlinked alike', () => {
    // The regression this pins: with the projection split across branches, the
    // linked crumbs came out blank and only the last one had its label.
    expect(texts()).toEqual(['Home', 'Docs', 'Breadcrumbs']);
    expect(texts().every(t => t.length > 0)).toBe(true);
  });

  it('presents itself as a named navigation landmark', () => {
    expect(nav().getAttribute('aria-label')).toBe('Breadcrumbs');

    fixture.componentInstance.ariaLabel.set('You are here');
    fixture.detectChanges();
    expect(nav().getAttribute('aria-label')).toBe('You are here');
  });

  it('marks only the last crumb as the current page', () => {
    const current = crumbs().filter(c => c.getAttribute('aria-current') === 'page');

    expect(current).toHaveLength(1);
    expect(current[0].textContent.trim()).toBe('Breadcrumbs');
  });

  it('links the crumbs behind you and not the one you are on', () => {
    expect(crumbs().map(c => c.getAttribute('href'))).toEqual(['/', '/docs', null]);
  });

  it('keeps the current crumb out of the tab order', () => {
    // It goes nowhere, so a tab stop on it is a stop that does nothing.
    expect(crumbs()[2].getAttribute('tabindex')).toBe('-1');
    expect(crumbs()[0].getAttribute('tabindex')).toBeNull();
  });

  it('opens an external crumb safely', () => {
    fixture.componentInstance.external.set(true);
    fixture.detectChanges();

    expect(crumbs()[1].getAttribute('target')).toBe('_blank');
    // `noopener` is the security half — without it the opened page can reach
    // back through `window.opener`.
    expect(crumbs()[1].getAttribute('rel')).toContain('noopener');
  });

  it('publishes the separator as a custom property, so it never reaches the reader', () => {
    fixture.componentInstance.separator.set('›');
    fixture.detectChanges();

    // Drawn by a `::before` from `--wr-breadcrumbs-separator` rather than as an
    // element between the steps. A pseudo-element alone is NOT silent — generated
    // content is read like text — which is what the empty alternative text in the
    // case below is for.
    const host = root().querySelector<HTMLElement>('wr-breadcrumbs')!;
    expect(host.style.getPropertyValue('--wr-breadcrumbs-separator')).toBe('"›"');
    expect(root().querySelector('.wr-breadcrumbs__separator')).toBeNull();
  });

  it('leaves the default separator to the stylesheet, where a theme can reach it', () => {
    expect(
      root().querySelector<HTMLElement>('wr-breadcrumbs')!.style.getPropertyValue('--wr-breadcrumbs-separator')
    ).toBe('');
  });

  it('gives the drawn separator empty alternative text, so it is never announced', () => {
    // A SOURCE assertion: jsdom builds no accessibility tree and computes no
    // generated content. In a browser the trail read "Home, slash, Components,
    // slash, …" and the current crumb "slash Current page" until the `content`
    // carried `/ ''`.
    const scss = readFileSync(join(process.cwd(), 'projects/lib/breadcrumbs/styles/_rules.scss'), 'utf8');
    const rule = /&:not\(:first-child\)::before \{([^}]*)\}/.exec(scss)?.[1] ?? '';

    expect(rule).toMatch(/content: var\(--wr-breadcrumbs-separator\) \/ '';/);
  });

  it('links a crumb given a plain href, not just a routerLink', () => {
    // `RouterLink` bound unconditionally owns the anchor's `href` and nulls it
    // whenever `routerLink` is null — so the documented `href` input rendered
    // text that navigates nowhere. Both forms have to produce a link.
    expect(crumbs()[0].getAttribute('href')).toBe('/');
  });

  it('escapes a separator that would close the CSS string it is wrapped in', () => {
    // Verbatim from a security audit of 13.0.0. The glyph is wrapped in quotes
    // here and unwrapped by `content:` in the stylesheet, so an unescaped `"`
    // ends the library's own string and the rest is parsed as CSS —
    // `content: "/" url("…") ""`, an image the browser fetches.
    fixture.componentInstance.separator.set('/" url("https://beacon.example/breadcrumbs-separator") "');
    fixture.detectChanges();

    const host = root().querySelector<HTMLElement>('wr-breadcrumbs')!;
    const value = host.style.getPropertyValue('--wr-breadcrumbs-separator');

    // The payload survives as TEXT — escaping is lossless, so a separator that is
    // itself a quote still renders — but every `"` inside it is escaped, so the
    // value is one CSS string and no `url()` is ever parsed out of it.
    expect(value.startsWith('"') && value.endsWith('"')).toBe(true);
    // Every inner `"` carries a backslash, so none of them can end the string.
    // Dropping the escaped pairs must leave no quote behind — that is the whole
    // property, and it is what a `.not.toContain('"')` on the raw text gets wrong.
    expect(value.slice(1, -1).replace(/\\"/g, '')).not.toContain('"');
    expect(value).toContain('\\"');
  });
});

describe('WrBreadcrumbs with router links', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RouterHost>>;

  const crumbs = (): HTMLAnchorElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('wr-breadcrumbs-item a'),
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(RouterHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the label of every router crumb', () => {
    // The other half of the projection trap: the two anchors are now separate
    // `@if` branches, so a label that only reached one of them would leave this
    // whole trail blank while the `href` suite above stayed green.
    expect(crumbs().map(c => c.textContent.trim())).toEqual(['Home', 'Components', 'Breadcrumbs']);
  });

  it('lets RouterLink build the href, from a string and from a commands array', () => {
    expect(crumbs().map(c => c.getAttribute('href'))).toEqual(['/', '/reference/components', null]);
  });

  it('still renders the icon beside the label', () => {
    expect(crumbs()[0].querySelector('.wr-breadcrumbs__icon')).not.toBeNull();
  });

  it('marks the last crumb as the current page here too', () => {
    expect(crumbs()[2].getAttribute('aria-current')).toBe('page');
    expect(crumbs()[0].getAttribute('aria-current')).toBeNull();
  });
});

// A `?` inside `routerLink` is part of the path, and the router escapes it:
// `/debts?date=1` came out as `/debts%3Fdate%3D1`.
describe('WrBreadcrumbs with query parameters', () => {
  @Component({
    imports: [WrBreadcrumbs, WrBreadcrumbsItem],
    template: `
      <wr-breadcrumbs>
        <wr-breadcrumbs-item routerLink="/debts" [queryParams]="{ date: '2026-11-01', page: 2 }"
          >Debts</wr-breadcrumbs-item
        >
        <wr-breadcrumbs-item href="/plain" [queryParams]="{ ignored: 1 }">Plain</wr-breadcrumbs-item>
        <wr-breadcrumbs-item>Current</wr-breadcrumbs-item>
      </wr-breadcrumbs>
    `,
  })
  class QueryHost {}

  it('puts them on a router crumb, and leaves an href crumb alone', () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    const fixture = TestBed.createComponent(QueryHost);
    fixture.detectChanges();
    const hrefs = [...(fixture.nativeElement as HTMLElement).querySelectorAll('wr-breadcrumbs-item a')].map(a =>
      a.getAttribute('href')
    );

    expect(hrefs).toEqual(['/debts?date=2026-11-01&page=2', '/plain', null]);
    fixture.destroy();
  });
});

/**
 * The landmark name with nothing bound. `RouterHost` above passes no
 * `[ariaLabel]`, which is the case the `Host` suite could never reach — it binds
 * the input from a signal, so it only ever exercised the override path.
 */
describe('WrBreadcrumbs landmark name', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    localStorage.clear();
  });

  const nameOf = async (providers: unknown[]): Promise<string | null> => {
    TestBed.configureTestingModule({ providers: [provideRouter([]), ...(providers as never[])] });
    const fixture = TestBed.createComponent(RouterHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    return (fixture.nativeElement as HTMLElement).querySelector('nav')!.getAttribute('aria-label');
  };

  it('comes out of the catalog, not out of the input default', async () => {
    // It used to be `input('Breadcrumbs')`, so this landmark announced in English
    // beside a `wr-sidebar` announcing "Боковая панель" — and the only escape was
    // restating `[ariaLabel]` on every trail in the app.
    expect(
      await nameOf([
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ])
    ).toBe('Хлебные крошки');
  });

  it('falls back to English when no catalog carries the key', async () => {
    expect(await nameOf([])).toBe('Breadcrumbs');
  });
});

/**
 * jsdom has no layout, so a cut label is one whose `scrollWidth` the spec sets
 * past its `clientWidth`. The compiled sheet goes into the document for the
 * half that is CSS: the label has no box until the trail is `truncate`.
 */
describe('WrBreadcrumbs truncate', () => {
  const LONG = 'Quarterly revenue forecast for the northern region';

  @Component({
    imports: [WrBreadcrumbs, WrBreadcrumbsItem],
    template: `
      <wr-breadcrumbs [truncate]="truncate()">
        <wr-breadcrumbs-item href="/boards">Quarterly revenue forecast for the northern region</wr-breadcrumbs-item>
        <wr-breadcrumbs-item>Task 12</wr-breadcrumbs-item>
      </wr-breadcrumbs>
    `,
  })
  class TruncateHost {
    readonly truncate = signal(true);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<TruncateHost>>;
  let sheet: HTMLStyleElement;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trail = (): HTMLElement => root().querySelector<HTMLElement>('wr-breadcrumbs')!;
  const items = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('wr-breadcrumbs-item')];
  const label = (index: number): HTMLElement => items()[index].querySelector<HTMLElement>('.wr-breadcrumbs__label')!;

  const hover = (index: number, scrollWidth: number, clientWidth: number): void => {
    Object.defineProperty(label(index), 'scrollWidth', { configurable: true, value: scrollWidth });
    Object.defineProperty(label(index), 'clientWidth', { configurable: true, value: clientWidth });
    items()[index].dispatchEvent(new Event('pointerenter'));
    fixture.detectChanges();
  };

  beforeEach(() => {
    sheet = document.createElement('style');
    sheet.textContent = compileSass(`@use 'breadcrumbs/styles';`);
    document.head.append(sheet);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(TruncateHost);
    fixture.detectChanges();
    document.body.append(root());
  });

  afterEach(() => {
    fixture.destroy();
    sheet.remove();
  });

  it('takes the modifier only when asked, and cuts the label only under it', () => {
    expect(trail().className).toBe('wr-breadcrumbs wr-breadcrumbs--truncate');
    expect(getComputedStyle(label(0)).textOverflow).toBe('ellipsis');
    expect(getComputedStyle(label(0)).whiteSpace).toBe('nowrap');

    fixture.componentInstance.truncate.set(false);
    fixture.detectChanges();
    expect(trail().className).toBe('wr-breadcrumbs');
    expect(getComputedStyle(label(0)).display).toBe('contents');
    expect(getComputedStyle(label(0)).whiteSpace).not.toBe('nowrap');
  });

  it('keeps the full text in the DOM, where the accessible name comes from', () => {
    expect(label(0).textContent.trim()).toBe(LONG);
    expect(items()[0].querySelector('a')!.textContent.trim()).toBe(LONG);
    expect(label(0).hasAttribute('title')).toBe(false);
  });

  it('gives a cut label its full text as a title on hover, and takes it back', () => {
    hover(0, 420, 256);
    expect(label(0).getAttribute('title')).toBe(LONG);

    hover(0, 256, 256);
    expect(label(0).hasAttribute('title')).toBe(false);
  });

  it('gives a label that fits no title', () => {
    hover(1, 60, 60);
    expect(label(1).hasAttribute('title')).toBe(false);
  });
});
