import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Header } from './header';

import type { SidebarGroup } from '#types';

@Component({ template: '' })
class Page {}

const SECTION: readonly SidebarGroup[] = [
  { title: 'Alpha', url: '/docs/alpha' },
  { title: 'Beta', url: '/docs/beta' },
];

/**
 * The phone menu: one burger, one drawer. Which parts a width shows is CSS and
 * out of jsdom's reach; this holds what the drawer contains and how it opens
 * and closes. The panel mounts into the overlay container, so it is queried off
 * `document`.
 */
describe('ngwr-header menu', () => {
  let fixture: ComponentFixture<Header>;
  let router: Router;
  let reveal: ReturnType<typeof vi.fn>;
  const scrollIntoView = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollIntoView');

  const burger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('.ngwr-header__burger button')!;
  const sheet = (): HTMLElement | null => document.querySelector<HTMLElement>('.ngwr-header__sheet');
  const sectionNav = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer__panel ngwr-sidebar');

  async function open(): Promise<void> {
    burger().focus();
    burger().click();
    // The sheet is a deferred block: its chunk loads on the first open.
    await vi.waitFor(() => expect(sheet()).not.toBeNull());
    await fixture.whenStable();
  }

  beforeEach(async () => {
    // jsdom has neither; the header measures itself and the menu scrolls to the current row.
    vi.stubGlobal(
      'ResizeObserver',
      class {
        readonly observe = vi.fn();
        readonly disconnect = vi.fn();
      }
    );
    reveal = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollIntoView', { value: reveal, configurable: true, writable: true });

    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: '', component: Page },
          {
            path: 'docs',
            data: { sidebar: SECTION },
            children: [
              { path: 'alpha', component: Page },
              { path: 'beta', component: Page },
            ],
          },
        ]),
      ],
    });
    router = TestBed.inject(Router);
    await router.navigateByUrl('/docs/alpha');

    fixture = TestBed.createComponent(Header);
    await fixture.whenStable();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    if (scrollIntoView) Object.defineProperty(Element.prototype, 'scrollIntoView', scrollIntoView);
    else delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('opens from the one burger, which says so', async () => {
    expect(burger().getAttribute('aria-expanded')).toBe('false');

    await open();

    expect(burger().getAttribute('aria-expanded')).toBe('true');
    expect(document.querySelector('.wr-drawer__panel')).not.toBeNull();
  });

  it('holds the section list, the settings and the external links', async () => {
    await open();

    const rows = Array.from(sectionNav()!.querySelectorAll('.wr-sidebar__row'), row => row.textContent.trim());
    expect(rows).toEqual(['Alpha', 'Beta']);
    expect(sectionNav()!.querySelector('[aria-current="page"]')?.textContent.trim()).toBe('Alpha');

    expect(sheet()!.querySelectorAll('.ngwr-header__sheet-phone wr-segmented')).toHaveLength(3);

    const external = Array.from(sheet()!.querySelectorAll('a[target="_blank"]'), a => a.textContent.trim());
    expect(external).toEqual(['GitHub', 'npm', 'Playground on StackBlitz']);
  });

  it('scrolls to the current row as it opens', async () => {
    await open();

    await vi.waitFor(() => expect(reveal).toHaveBeenCalled());
    expect(reveal.mock.contexts[0]).toBe(sectionNav()!.querySelector('.wr-sidebar__row--active'));
  });

  it('marks the section list empty on a page outside every section', async () => {
    await router.navigateByUrl('/');
    await open();

    expect(sectionNav()!.classList).toContain('ngwr-sidebar--empty');
  });

  it('closes once a picked page has loaded', async () => {
    await open();

    sectionNav()!.querySelector<HTMLAnchorElement>('a[href="/docs/beta"]')!.click();
    await vi.waitFor(() => expect(router.url).toBe('/docs/beta'));
    await fixture.whenStable();

    expect(burger().getAttribute('aria-expanded')).toBe('false');
  });

  it('closes on Escape and hands focus back to the burger', async () => {
    await open();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await fixture.whenStable();

    expect(burger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(burger());
  });
});
