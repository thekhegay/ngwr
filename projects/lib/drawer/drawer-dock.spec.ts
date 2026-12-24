import { Component, PLATFORM_ID, type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { WrDrawerTitle } from './directives';
import { WrDrawer } from './drawer';
import type { WrDrawerPosition } from './types';

const WIDE = '(min-width: 75rem)';

@Component({
  imports: [WrDrawer, WrDrawerTitle],
  template: `
    <button type="button" class="opener">Open</button>
    <input class="page-field" />
    <wr-drawer
      [(open)]="open"
      [dockAt]="dockAt()"
      [position]="position()"
      [width]="width()"
      [hasBackdrop]="hasBackdrop()"
      [closeOnEscape]="closeOnEscape()"
    >
      <h2 wrDrawerTitle>Order 4821</h2>
      <input class="inside" />
    </wr-drawer>
  `,
})
class Host {
  readonly open = signal(false);
  readonly dockAt = signal<string | null>(WIDE);
  readonly position = signal<WrDrawerPosition>('right');
  readonly width = signal('25rem');
  readonly hasBackdrop = signal(true);
  readonly closeOnEscape = signal(true);
}

/**
 * `dockAt`: the same `<wr-drawer>` drawn in the page while a media query
 * matches and as the overlay while it does not.
 */
describe('WrDrawer dockAt', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let host: Host;
  let resize: (matches: boolean) => void;

  const q = <T extends HTMLElement = HTMLElement>(selector: string): T => document.querySelector<T>(selector)!;
  const drawer = (): HTMLElement => q('wr-drawer');
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer-overlay');
  const backdrop = (): HTMLElement | null => document.querySelector<HTMLElement>('.cdk-overlay-backdrop');
  const escapeFrom = (el: Element): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    return event;
  };

  const setup = (wide: boolean, providers: Provider[] = []): void => {
    const listeners = new Set<(event: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === WIDE && wide,
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
        if (query === WIDE) listeners.add(listener);
      },
      removeEventListener: () => undefined,
    }));
    resize = matches => listeners.forEach(listener => listener({ matches }));
    // The block strategy restores the scroll position on close; jsdom has no `scroll()`.
    vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    fixture.detectChanges();
  };

  const openFrom = async (opener: HTMLElement): Promise<void> => {
    opener.focus();
    host.open.set(true);
    await fixture.whenStable();
  };

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('draws an open drawer in the page while the query matches', async () => {
    setup(true);
    expect(drawer().style.display).toBe('none');

    await openFrom(q('.opener'));

    expect(drawer().classList).toContain('wr-drawer--docked');
    expect(drawer().style.display).toBe('');
    expect(drawer().style.width).toBe('25rem');
    expect(drawer().querySelector('.wr-drawer__panel--docked .inside')).not.toBeNull();
    expect(pane()).toBeNull();
    expect(backdrop()).toBeNull();
    expect(document.documentElement.classList).not.toContain('cdk-global-scrollblock');
    expect((fixture.nativeElement as HTMLElement).hasAttribute('inert')).toBe(false);
  });

  it('is a landmark named by its title when docked', async () => {
    setup(true);
    await openFrom(q('.opener'));

    expect(drawer().getAttribute('role')).toBe('complementary');
    expect(drawer().getAttribute('aria-labelledby')).toBe(q('.wr-drawer__title').id);
    expect(drawer().hasAttribute('aria-modal')).toBe(false);
  });

  it('is the usual overlay while the query does not match', async () => {
    setup(false);
    await openFrom(q('.opener'));

    expect(pane()!.querySelector('.inside')).not.toBeNull();
    expect(pane()!.querySelector('.wr-drawer__panel--docked')).toBeNull();
    expect(backdrop()).not.toBeNull();
    expect(drawer().style.display).toBe('none');
    expect(drawer().classList).not.toContain('wr-drawer--docked');
    expect(drawer().hasAttribute('role')).toBe(false);
  });

  it('follows width while docked', async () => {
    setup(true);
    await openFrom(q('.opener'));

    host.width.set('30rem');
    await fixture.whenStable();

    expect(drawer().style.width).toBe('30rem');
  });

  it('moves an open drawer over the page and back without closing it', async () => {
    setup(true);
    await openFrom(q('.opener'));
    const field = q<HTMLInputElement>('.inside');
    field.value = 'typed';
    field.focus();

    resize(false);
    await fixture.whenStable();

    expect(host.open()).toBe(true);
    expect(pane()!.querySelector('.inside')).toBe(field);
    expect(field.value).toBe('typed');
    expect(document.activeElement).toBe(field);
    expect(drawer().style.display).toBe('none');
    expect(drawer().hasAttribute('role')).toBe(false);
    expect(drawer().style.width).toBe('');

    resize(true);
    await fixture.whenStable();

    expect(host.open()).toBe(true);
    expect(pane()).toBeNull();
    expect(backdrop()).toBeNull();
    expect(drawer().querySelector('.inside')).toBe(field);
    expect(document.activeElement).toBe(field);
  });

  it('still returns focus to the opener after it has moved', async () => {
    setup(true);
    await openFrom(q('.opener'));
    resize(false);
    await fixture.whenStable();

    host.open.set(false);
    await fixture.whenStable();

    expect(pane()).toBeNull();
    expect(document.activeElement).toBe(q('.opener'));
  });

  it('moves focus into the docked panel on open', async () => {
    setup(true);
    await openFrom(q('.opener'));

    expect(document.activeElement).toBe(drawer());
  });

  it('closes on Escape from inside and returns focus to the opener', async () => {
    setup(true);
    await openFrom(q('.opener'));
    q('.inside').focus();

    const event = escapeFrom(q('.inside'));
    await fixture.whenStable();

    expect(event.defaultPrevented).toBe(true);
    expect(host.open()).toBe(false);
    expect(drawer().style.display).toBe('none');
    expect(drawer().querySelector('.inside')).toBeNull();
    expect(document.activeElement).toBe(q('.opener'));
  });

  it('leaves an Escape pressed on the page, or already handled inside, alone', async () => {
    setup(true);
    await openFrom(q('.opener'));

    escapeFrom(q('.page-field'));
    q('.inside').addEventListener('keydown', event => event.preventDefault(), { once: true });
    escapeFrom(q('.inside'));
    await fixture.whenStable();

    expect(host.open()).toBe(true);
  });

  it('honours closeOnEscape when docked', async () => {
    setup(true);
    host.closeOnEscape.set(false);
    await openFrom(q('.opener'));

    escapeFrom(q('.inside'));
    await fixture.whenStable();

    expect(host.open()).toBe(true);
  });

  it('does not take focus back from a page field the reader moved to', async () => {
    setup(true);
    await openFrom(q('.opener'));
    q('.page-field').focus();

    host.open.set(false);
    await fixture.whenStable();

    expect(document.activeElement).toBe(q('.page-field'));
  });

  it.each(['top', 'bottom'] as const)('ignores dockAt at %s', async position => {
    setup(true);
    host.position.set(position);
    await openFrom(q('.opener'));

    expect(pane()).not.toBeNull();
    expect(drawer().classList).not.toContain('wr-drawer--docked');
    expect(drawer().style.display).toBe('none');
  });

  it('docks nothing on the server', async () => {
    setup(true, [{ provide: PLATFORM_ID, useValue: 'server' }]);
    host.open.set(true);
    await fixture.whenStable();

    expect(drawer().classList).not.toContain('wr-drawer--docked');
    expect(drawer().style.display).toBe('none');
    expect(drawer().querySelector('.inside')).toBeNull();
  });

  it.each([WIDE, null])('draws no overlay on the server and keeps the drawer open, dockAt %s', async dockAt => {
    setup(true, [{ provide: PLATFORM_ID, useValue: 'server' }]);
    host.dockAt.set(dockAt);
    host.open.set(true);
    await fixture.whenStable();

    expect(document.querySelector('.cdk-overlay-container')).toBeNull();
    expect(backdrop()).toBeNull();
    expect(pane()).toBeNull();
    expect(host.open()).toBe(true);
  });

  it('changes the backdrop of an open drawer at once, around the same content', async () => {
    setup(false);
    await openFrom(q('.opener'));
    const field = q<HTMLInputElement>('.inside');
    field.focus();
    expect(backdrop()).not.toBeNull();

    host.hasBackdrop.set(false);
    await fixture.whenStable();

    expect(host.open()).toBe(true);
    expect(backdrop()).toBeNull();
    expect(pane()!.hasAttribute('aria-modal')).toBe(false);
    expect(document.documentElement.classList).not.toContain('cdk-global-scrollblock');
    expect(pane()!.querySelector('.inside')).toBe(field);
    expect(document.activeElement).toBe(field);

    q('.page-field').focus();
    host.hasBackdrop.set(true);
    await fixture.whenStable();

    expect(backdrop()).not.toBeNull();
    expect(pane()!.getAttribute('aria-modal')).toBe('true');
    // The page behind a modal is inert, so focus comes in.
    expect(pane()!.contains(document.activeElement)).toBe(true);
    expect(document.querySelectorAll('.wr-drawer-overlay')).toHaveLength(1);
  });
});
