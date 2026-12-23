import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { provideWrIcons, wrSvgIcon } from 'ngwr/icon';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

import { WrBottomNav, WrBottomNavMore } from './bottom-nav';
import type { WrBottomNavItem } from './public-api';

/** Minimal valid SVG: the registry rejects markup with no root element. */
const ICON = '<svg viewBox="0 0 24 24"><path d="M1 1" /></svg>';

const ITEMS: readonly WrBottomNavItem[] = [
  { title: 'Home', icon: 'home', href: '#home', current: true },
  { title: 'Orders', icon: 'cart', href: '#orders', count: 3, countLabel: '3 new orders' },
  { title: 'Scan', icon: 'home' },
];

const MORE: readonly WrBottomNavItem[] = [
  { title: 'Settings', icon: 'home', href: '#settings' },
  { title: 'Messages', href: '#messages', count: 120 },
];

@Component({
  imports: [WrBottomNav, WrBottomNavMore],
  template: `<wr-bottom-nav
    [items]="items()"
    [moreItems]="moreItems()"
    [moreCurrent]="moreCurrent()"
    [ariaLabel]="ariaLabel()"
    [moreLabel]="moreLabel()"
    [fixed]="fixed()"
    [(moreOpen)]="moreOpen"
    (itemClick)="clicked.push($event.title)"
  >
    @if (extra()) {
      <p wrBottomNavMore class="extra">Signed in as Ada</p>
    }
  </wr-bottom-nav>`,
})
class Host {
  readonly items = signal<readonly WrBottomNavItem[]>(ITEMS);
  readonly moreItems = signal<readonly WrBottomNavItem[]>(MORE);
  readonly moreCurrent = signal(false);
  readonly ariaLabel = signal<string | null>(null);
  readonly moreLabel = signal<string | null>(null);
  readonly fixed = signal(false);
  readonly moreOpen = signal(false);
  readonly extra = signal(false);
  readonly clicked: string[] = [];
}

/** The name a screen reader builds: text nodes, `aria-hidden` subtrees left out, a space at every element boundary. */
function spoken(el: Element): string {
  let out = '';
  const walk = (node: Node): void => {
    if (node.nodeType === Node.TEXT_NODE) out += node.textContent;
    else if (node instanceof Element && node.getAttribute('aria-hidden') !== 'true') {
      out += ' ';
      node.childNodes.forEach(walk);
      out += ' ';
    }
  };
  el.childNodes.forEach(walk);
  return out.replace(/\s+/g, ' ').trim();
}

describe('WrBottomNav', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-bottom-nav')!;
  const items = (): HTMLElement[] => [
    ...host().querySelectorAll<HTMLElement>('.wr-bottom-nav__item:not(.wr-bottom-nav__item--more)'),
  ];
  const item = (title: string): HTMLElement =>
    items().find(el => el.querySelector('.wr-bottom-nav__label')!.textContent.trim() === title)!;
  const more = (): HTMLButtonElement | null => host().querySelector<HTMLButtonElement>('.wr-bottom-nav__item--more');
  const sheet = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-bottom-nav__sheet');
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-bottom-nav__row')];
  const row = (title: string): HTMLElement =>
    rows().find(el => el.querySelector('.wr-bottom-nav__row-title')!.textContent.trim() === title)!;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  const create = async (providers: unknown[] = []): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideWrIcons([wrSvgIcon('home', ICON), wrSvgIcon('cart', ICON)]), ...(providers as never[])],
    });
    fixture = TestBed.createComponent(Host);
    await settle();
  };

  beforeEach(() => create());
  afterEach(() => fixture.destroy());

  it('is a named navigation landmark holding a list', () => {
    expect(host().getAttribute('role')).toBe('navigation');
    expect(host().getAttribute('aria-label')).toBe('Main navigation');
    expect(host().querySelector(':scope > ul.wr-bottom-nav__list')).not.toBeNull();
    expect(host().querySelectorAll('.wr-bottom-nav__list > li').length).toBe(4);
  });

  it('takes the landmark name from ariaLabel', async () => {
    fixture.componentInstance.ariaLabel.set('Shop');
    await settle();

    expect(host().getAttribute('aria-label')).toBe('Shop');
  });

  it('renders a link for an item with href and a button for one without', () => {
    expect(item('Home').tagName).toBe('A');
    expect(item('Home').getAttribute('href')).toBe('#home');
    expect(item('Scan').tagName).toBe('BUTTON');
    expect(item('Scan').getAttribute('type')).toBe('button');
  });

  it('keeps every item in the tab order', () => {
    for (const el of [...items(), more()!]) {
      expect(['A', 'BUTTON']).toContain(el.tagName);
      expect(el.hasAttribute('tabindex')).toBe(false);
      expect(el.hasAttribute('disabled')).toBe(false);
    }
  });

  it('marks only the current item with aria-current="page"', async () => {
    expect(item('Home').getAttribute('aria-current')).toBe('page');
    expect(item('Home').classList).toContain('wr-bottom-nav__item--current');
    expect(item('Orders').hasAttribute('aria-current')).toBe(false);

    fixture.componentInstance.items.set([
      { title: 'Home', href: '#home' },
      { title: 'Scan', current: true },
    ]);
    await settle();

    expect(item('Home').hasAttribute('aria-current')).toBe(false);
    expect(item('Scan').getAttribute('aria-current')).toBe('page');
  });

  it('draws the count in a badge and reads its label after the title', () => {
    const orders = item('Orders');
    const badge = orders.querySelector<HTMLElement>('wr-badge')!;

    expect(badge.textContent.trim()).toBe('3');
    expect(badge.getAttribute('aria-hidden')).toBe('true');
    expect(spoken(orders)).toBe('Orders 3 new orders');
    expect(spoken(item('Home'))).toBe('Home');
    expect(item('Home').querySelector('wr-badge')).toBeNull();
  });

  it('reads the bare count with no countLabel and draws nothing for zero', async () => {
    fixture.componentInstance.items.set([
      { title: 'Inbox', href: '#inbox', count: 7 },
      { title: 'Tasks', href: '#tasks', count: 0, countLabel: 'no tasks' },
    ]);
    await settle();

    expect(spoken(item('Inbox'))).toBe('Inbox 7');
    expect(item('Tasks').querySelector('wr-badge')).toBeNull();
    expect(spoken(item('Tasks'))).toBe('Tasks');
  });

  it('emits itemClick for a link and for a button', () => {
    item('Orders').click();
    item('Scan').click();

    expect(fixture.componentInstance.clicked).toEqual(['Orders', 'Scan']);
  });

  it('throws for an item with url when no routing adapter is provided', async () => {
    fixture.componentInstance.items.set([{ title: 'Home', url: ['/'] }]);

    expect(() => fixture.detectChanges()).toThrowError(/WrBottomNavRouting/);
    fixture.componentInstance.items.set(ITEMS);
    await settle();
  });

  it('pins itself to the viewport only with fixed', async () => {
    expect(host().classList).not.toContain('wr-bottom-nav--fixed');

    fixture.componentInstance.fixed.set(true);
    await settle();

    expect(host().classList).toContain('wr-bottom-nav--fixed');
  });

  describe('More', () => {
    it('shows no More item with no moreItems and no projected content', async () => {
      fixture.componentInstance.moreItems.set([]);
      await settle();

      expect(more()).toBeNull();
      expect(host().querySelectorAll('.wr-bottom-nav__list > li').length).toBe(3);
    });

    it('is a button that says it opens a dialog and whether it is open', async () => {
      expect(more()!.getAttribute('type')).toBe('button');
      expect(more()!.getAttribute('aria-haspopup')).toBe('dialog');
      expect(more()!.getAttribute('aria-expanded')).toBe('false');
      expect(spoken(more()!)).toBe('More');
      expect(sheet()).toBeNull();

      more()!.click();
      await settle();

      expect(more()!.getAttribute('aria-expanded')).toBe('true');
      expect(fixture.componentInstance.moreOpen()).toBe(true);
    });

    it('opens a bottom drawer titled like the item, with the rest as rows', async () => {
      more()!.click();
      await settle();

      const overlay = document.querySelector<HTMLElement>('.wr-drawer-overlay')!;
      expect(overlay.className).toContain('wr-drawer-overlay--bottom');
      expect(overlay.getAttribute('role')).toBe('dialog');
      expect(document.querySelector('.wr-drawer__title')!.textContent.trim()).toBe('More');
      expect(rows().map(el => el.querySelector('.wr-bottom-nav__row-title')!.textContent.trim())).toEqual([
        'Settings',
        'Messages',
      ]);
      expect(row('Settings').tagName).toBe('A');
      expect(row('Settings').getAttribute('href')).toBe('#settings');
      expect(row('Messages').querySelector('wr-badge')!.textContent.trim()).toBe('99+');
      expect(spoken(row('Messages'))).toBe('Messages 120');
    });

    it('opens from the model and names the item and the sheet from moreLabel', async () => {
      fixture.componentInstance.moreLabel.set('Menu');
      fixture.componentInstance.moreOpen.set(true);
      await settle();

      expect(spoken(more()!)).toBe('Menu');
      expect(document.querySelector('.wr-drawer__title')!.textContent.trim()).toBe('Menu');
    });

    it('closes the sheet and emits when a row is chosen', async () => {
      more()!.click();
      await settle();

      row('Settings').click();
      await settle();

      expect(fixture.componentInstance.moreOpen()).toBe(false);
      expect(more()!.getAttribute('aria-expanded')).toBe('false');
      expect(fixture.componentInstance.clicked).toEqual(['Settings']);
    });

    it('paints More as holding the current page, and says so, without aria-current', async () => {
      expect(more()!.classList).not.toContain('wr-bottom-nav__item--current');

      fixture.componentInstance.moreItems.set([{ title: 'Settings', href: '#settings', current: true }]);
      await settle();

      expect(more()!.classList).toContain('wr-bottom-nav__item--current');
      expect(more()!.hasAttribute('aria-current')).toBe(false);
      expect(spoken(more()!)).toBe('More contains the current page');

      more()!.click();
      await settle();

      expect(row('Settings').getAttribute('aria-current')).toBe('page');
      expect(row('Settings').classList).toContain('wr-bottom-nav__row--current');
    });

    it('takes moreCurrent for a page linked from projected content', async () => {
      fixture.componentInstance.moreCurrent.set(true);
      await settle();

      expect(more()!.classList).toContain('wr-bottom-nav__item--current');
    });

    it('shows More for projected content alone and draws it in the sheet', async () => {
      fixture.componentInstance.moreItems.set([]);
      fixture.componentInstance.extra.set(true);
      await settle();

      expect(more()).not.toBeNull();

      more()!.click();
      await settle();

      expect(sheet()!.querySelector('.wr-bottom-nav__sheet-list')).toBeNull();
      expect(sheet()!.querySelector('.extra')!.textContent.trim()).toBe('Signed in as Ada');
    });

    it('points aria-controls at the open sheet', async () => {
      expect(more()!.hasAttribute('aria-controls')).toBe(false);

      more()!.click();
      await settle();

      expect(document.getElementById(more()!.getAttribute('aria-controls')!)).toBe(sheet());
    });

    it('closes the model when the last More content goes, so the next does not open at once', async () => {
      more()!.click();
      await settle();

      fixture.componentInstance.moreItems.set([]);
      await settle();

      expect(fixture.componentInstance.moreOpen()).toBe(false);

      fixture.componentInstance.moreItems.set(MORE);
      await settle();

      expect(more()!.getAttribute('aria-expanded')).toBe('false');
      expect(sheet()).toBeNull();
    });
  });

  it('reads its built-in strings from the i18n catalog', async () => {
    await create([
      provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
      provideWrI18nStaticLoader({ ru: wrRu }),
    ]);
    fixture.componentInstance.moreCurrent.set(true);
    await settle();

    expect(host().getAttribute('aria-label')).toBe('Основная навигация');
    expect(spoken(more()!)).toBe('Ещё содержит текущую страницу');
  });
});

function rule(css: string, selector: string): string {
  const bodies = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, list]) => list.split(',').some(part => part.trim() === selector))
    .map(([, , body]) => body.trim());
  if (bodies.length === 0) throw new Error(`no rule for ${selector}`);
  return bodies.join(' ');
}

/** jsdom applies no stylesheet, so what a rule does is read off the compiled sheet. */
describe('WrBottomNav stylesheet', { timeout: COMPILE_TIMEOUT }, () => {
  const css = (): string => compileSass(`@use 'bottom-nav/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

  it('pads the bar by the bottom safe area and keeps items above the 44px target', () => {
    const base = rule(css(), '.wr-bottom-nav');

    expect(base).toContain('--wr-bottom-nav-safe-area: env(safe-area-inset-bottom, 0px);');
    expect(base).toContain('padding-bottom: var(--wr-bottom-nav-safe-area);');
    expect(base).toContain('--wr-bottom-nav-height: 3.5rem;');
    expect(rule(css(), '.wr-bottom-nav__item')).toContain('min-height: var(--wr-bottom-nav-height);');
    expect(rule(css(), '.wr-bottom-nav__sheet')).toContain('--wr-bottom-nav-row-height: 2.75rem;');
    expect(rule(css(), '.wr-bottom-nav__row')).toContain('min-height: var(--wr-bottom-nav-row-height);');
  });

  // `.wr-badge` declares both hooks, so a value set on an ancestor never reaches it.
  it('pulls the count onto the icon from the badge itself, inside the bar', () => {
    const badge = rule(css(), '.wr-bottom-nav__icon > .wr-badge');

    expect(badge).toContain('--wr-badge-anchor-offset-x: 0.75rem;');
    expect(badge).toContain('--wr-badge-anchor-offset-y: 0.375rem;');
  });

  it('pins with logical insets, so the fixed bar is the same under RTL', () => {
    const fixed = rule(css(), '.wr-bottom-nav--fixed');

    expect(fixed).toContain('position: fixed;');
    expect(fixed).toContain('inset-inline: 0;');
    expect(fixed).toContain('inset-block-end: 0;');
  });

  it('paints through its own hooks, each defaulting to a role token', () => {
    const base = rule(css(), '.wr-bottom-nav');

    expect(base).toContain('--wr-bottom-nav-bg: var(--wr-color-surface);');
    expect(base).toContain('--wr-bottom-nav-color: var(--wr-color-on-surface-muted);');
    expect(base).toContain('--wr-bottom-nav-current-color: var(--wr-color-primary-ink);');
    expect(base).toContain('--wr-bottom-nav-current-bg: var(--wr-color-primary-soft);');
    expect(rule(css(), '.wr-bottom-nav__item--current')).toContain('color: var(--wr-bottom-nav-current-color);');
  });

  it('draws the focus ring inset on items and rows', () => {
    for (const selector of ['.wr-bottom-nav__item:focus-visible', '.wr-bottom-nav__row:focus-visible']) {
      expect(rule(css(), selector)).toContain(
        'outline: var(--wr-focus-ring-width) var(--wr-focus-ring-style, solid) var(--wr-focus-ring-color);'
      );
      expect(rule(css(), selector)).toContain('outline-offset: -2px;');
    }
  });
});
