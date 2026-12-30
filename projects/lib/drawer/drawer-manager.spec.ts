import { FocusMonitor, type FocusOrigin } from '@angular/cdk/a11y';
import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Location } from '@angular/common';
import { ApplicationRef, Component, type Type, inject, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { WrI18n, provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compileSass, matchedDeclarations } from '../spec-sass';

import { WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle } from './directives';
import { WrDrawerManager } from './drawer-manager';
import { WrDrawerRef } from './drawer-ref';
import type { WrDrawerOptions } from './types';

@Component({ template: '<p>panel body</p>' })
class Panel {}

@Component({ imports: [WrDrawerTitle], template: '<h2 wrDrawerTitle>Filters</h2>' })
class TitledPanel {}

@Component({ template: '<button type="button" class="inside">Inside</button>' })
class ButtonPanel {}

/**
 * The manager opens a drawer imperatively, so everything it owns is written
 * onto the overlay host rather than into a template — role, modality, and the
 * dismiss button it appends itself. Those attributes are the contract, and they
 * are queried off `document` because the panel lives in the overlay container.
 */
describe('WrDrawerManager', () => {
  const setup = (withCatalog: boolean): WrDrawerManager => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: withCatalog
        ? [
            provideWrI18n({ defaultLocale: 'en', availableLocales: ['en'] }),
            provideWrI18nStaticLoader({ en: { drawer: { close: 'Dismiss the panel' } } }),
          ]
        : [],
    });
    return TestBed.inject(WrDrawerManager);
  };

  const closeButton = (): HTMLElement | null => document.querySelector('.wr-drawer__close');
  const panel = (): HTMLElement | null => document.querySelector('.wr-drawer__panel');
  const backdrop = (): HTMLElement | null => document.querySelector('.wr-drawer-backdrop');

  afterEach(() => TestBed.resetTestingModule());

  it('hands focus back as a programmatic focus', () => {
    const opener = document.createElement('button');
    document.body.appendChild(opener);
    opener.focus();
    const manager = setup(false);
    const origins: FocusOrigin[] = [];
    TestBed.inject(FocusMonitor)
      .monitor(opener)
      .subscribe(origin => origin && origins.push(origin));
    const ref = manager.open(Panel);
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    ref.close();

    expect(document.activeElement).toBe(opener);
    expect(origins.at(-1)).toBe('program');
    opener.remove();
  });

  it('keeps Escape from the drawer underneath when closeOnEscape is false', async () => {
    const drawers = setup(false);
    const first = drawers.open(Panel);
    const second = drawers.open(Panel, { closeOnEscape: false });

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await TestBed.inject(ApplicationRef).whenStable();

    expect(document.querySelectorAll('.wr-drawer__panel')).toHaveLength(2);
    second.close();
    first.close();
  });

  it('names a panel with no title by ariaLabel, and lets a title win', () => {
    const drawers = setup(false);
    const plain = drawers.open(Panel, { ariaLabel: 'Filters' });
    TestBed.tick();

    expect(panel()!.getAttribute('aria-label')).toBe('Filters');
    expect(panel()!.hasAttribute('aria-labelledby')).toBe(false);
    plain.close();

    drawers.open(TitledPanel, { ariaLabel: 'Filters' });
    TestBed.tick();
    expect(panel()!.hasAttribute('aria-label')).toBe(false);
    expect(panel()!.getAttribute('aria-labelledby')).toBeTruthy();
  });

  it('presents the panel as a modal dialog', () => {
    setup(false).open(Panel);
    const host = document.querySelector('.wr-drawer__panel--closable')!;

    expect(host.getAttribute('role')).toBe('dialog');
    expect(host.getAttribute('aria-modal')).toBe('true');
  });

  it('names the dismiss button in plain English when no catalog is registered', () => {
    setup(false).open(Panel);

    // `WrI18n` is root-provided with an empty catalog and a `key => key` miss
    // handler, so a bare `t('drawer.close')` returns the KEY. An app that never
    // configured i18n — the documented default — got a button announced as
    // "drawer.close, button". axe cannot catch it: a name is present, it is
    // just the wrong one. `WrDialog` and `<wr-drawer>` already resolve this;
    // the manager was the path left behind.
    expect(closeButton()?.getAttribute('aria-label')).toBe('Close drawer');
  });

  it('keeps the English name and skips a custom missingHandler', () => {
    const missingHandler = vi.fn((key: string) => `[${key}]`);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [provideWrI18n({ defaultLocale: 'en', availableLocales: ['en'], missingHandler })],
    });
    TestBed.inject(WrDrawerManager).open(Panel);

    expect(closeButton()?.getAttribute('aria-label')).toBe('Close drawer');
    expect(missingHandler).not.toHaveBeenCalledWith('drawer.close', expect.anything());
  });

  it('prefers a registered catalog string over the fallback', async () => {
    const drawers = setup(true);
    // The static loader is async even when it serves an object literal, so the
    // catalog is not in place at construction time. Resolving the label per
    // open is what lets it win at all — a value read once at injection would
    // have frozen the fallback before this point.
    TestBed.tick();
    await Promise.resolve();
    await Promise.resolve();
    TestBed.tick();

    drawers.open(Panel);

    expect(closeButton()?.getAttribute('aria-label')).toBe('Dismiss the panel');
  });

  it('lets the caller override the label outright', () => {
    setup(false).open(Panel, { closeLabel: 'Close filters' });

    expect(closeButton()?.getAttribute('aria-label')).toBe('Close filters');
  });

  it('omits the dismiss button when closable is off', () => {
    setup(false).open(Panel, { closable: false });

    expect(closeButton()).toBeNull();
  });

  it('takes the panel back out of the document on close', () => {
    const ref = setup(false).open(Panel);
    expect(document.querySelector('.wr-drawer__close')).not.toBeNull();

    ref.close();

    expect(closeButton()).toBeNull();
  });

  /**
   * Nothing else ties a drawer to the route it was opened on: the overlay
   * belongs to a root service and is dismissed only by the backdrop, Escape, the
   * appended × or an explicit `close()`. So navigating away swapped the routed
   * view underneath and left the panel, its backdrop, its focus trap and the
   * page-wide scroll block over a page the user never opened them on.
   *
   * The scroll block is the one half not asserted here: CDK's
   * `BlockScrollStrategy` no-ops when the viewport does not scroll, and in jsdom
   * it never does. It comes down with the overlay either way.
   */
  describe('navigation', () => {
    it('closes when the app navigates', async () => {
      const ref = setup(false).open(Panel);
      const result = ref.awaitClose();

      TestBed.inject(Location).go('/elsewhere');
      await Promise.resolve();

      expect(panel()).toBeNull();
      expect(backdrop()).toBeNull();
      // Closed through the ref, not disposed behind its back: a caller sitting
      // on `awaitClose()` has to be released, and the focus trap has to come
      // down with it.
      await expect(result).resolves.toBeUndefined();
    });

    it('closes on the Back button', async () => {
      setup(false).open(Panel);

      window.dispatchEvent(new PopStateEvent('popstate'));
      await Promise.resolve();

      expect(panel()).toBeNull();
    });

    it('takes every stacked drawer with it', async () => {
      const drawers = setup(false);
      drawers.open(Panel);
      drawers.open(Panel);
      expect(document.querySelectorAll('.wr-drawer__panel')).toHaveLength(2);

      TestBed.inject(Location).go('/elsewhere-again');
      await Promise.resolve();

      // Both, not just the first: `Location` notifies its listeners with a
      // `forEach` over an array each close removes an entry from, so unhooking
      // synchronously would skip the one shifted into the slot it has passed.
      expect(document.querySelectorAll('.wr-drawer__panel')).toHaveLength(0);
    });

    it('stays put for a drawer that owns the navigation', async () => {
      setup(false).open(Panel, { closeOnNavigation: false });

      TestBed.inject(Location).go('/still-here');
      await Promise.resolve();

      expect(panel()).not.toBeNull();
    });

    it("under 'path' stays for a query or fragment change and closes when the path changes", async () => {
      const drawers = setup(false);
      const location = TestBed.inject(Location);
      location.go('/list');
      drawers.open(Panel, { closeOnNavigation: 'path' });

      location.go('/list', 'page=2');
      await Promise.resolve();
      expect(panel()).not.toBeNull();

      location.go('/list#top');
      await Promise.resolve();
      expect(panel()).not.toBeNull();

      location.go('/elsewhere');
      await Promise.resolve();
      expect(panel()).toBeNull();
    });
  });
});

/**
 * The imperative half of the non-modal rule `<wr-drawer>` pins: with
 * `hasBackdrop: false` nothing covers the page, so nothing traps it either.
 * Elements are handed a box because jsdom lays nothing out and the CDK's
 * `InteractivityChecker` would otherwise find nothing to focus.
 */
describe('WrDrawerManager without a backdrop', () => {
  let opener: HTMLButtonElement;
  let field: HTMLInputElement;

  const panel = (): HTMLElement | null => document.querySelector('.wr-drawer__panel');
  const inside = (): HTMLElement => document.querySelector<HTMLElement>('.inside')!;
  const escapeFrom = (el: Element): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
  };

  const openPanel = async (hasBackdrop = false): Promise<WrDrawerRef<ButtonPanel>> => {
    opener.focus();
    const ref = TestBed.inject(WrDrawerManager).open(ButtonPanel, {
      hasBackdrop,
      closable: false,
      autoFocus: 'first-tabbable',
    });
    TestBed.tick();
    await Promise.resolve();
    return ref;
  };

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    opener = document.body.appendChild(document.createElement('button'));
    field = document.body.appendChild(document.createElement('input'));
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    opener.remove();
    field.remove();
    vi.restoreAllMocks();
  });

  it('stays a dialog, without claiming to be modal', async () => {
    await openPanel();

    expect(panel()!.getAttribute('role')).toBe('dialog');
    expect(panel()!.hasAttribute('aria-modal')).toBe(false);
  });

  it('moves focus in, and lets it leave for the page', async () => {
    await openPanel();
    expect(document.activeElement).toBe(inside());

    field.focus();
    await new Promise(resolve => setTimeout(resolve));

    expect(document.activeElement).toBe(field);
  });

  it('closes on Escape from inside and returns focus to the opener', async () => {
    const ref = await openPanel();
    const closed = ref.awaitClose();

    escapeFrom(inside());

    await expect(closed).resolves.toBeUndefined();
    expect(document.activeElement).toBe(opener);
  });

  it('leaves an Escape that belongs to an input method alone', async () => {
    await openPanel();

    inside().dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true })
    );

    expect(panel()).not.toBeNull();
  });

  it('leaves an Escape pressed on the page to the page', async () => {
    await openPanel();
    field.focus();

    escapeFrom(field);

    expect(panel()).not.toBeNull();
  });

  it('still closes on Escape after a click on its text drops focus to the body', async () => {
    const ref = await openPanel();
    const closed = ref.awaitClose();
    // What a click on non-focusable content inside the panel leaves behind.
    inside().blur();
    expect(document.activeElement).toBe(document.body);

    escapeFrom(document.body);

    await expect(closed).resolves.toBeUndefined();
    expect(panel()).toBeNull();
  });

  it('does not take focus back from a page field the reader moved to', async () => {
    const ref = await openPanel();
    field.focus();

    ref.close();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(field);
  });

  it('is modal with a backdrop', async () => {
    await openPanel(true);

    expect(panel()!.getAttribute('aria-modal')).toBe('true');
    field.focus();
    await new Promise(resolve => setTimeout(resolve));
    expect(document.activeElement).toBe(inside());
  });
});

/**
 * The imperative half of the drawer's direction contract, and the same two
 * halves as `<wr-drawer>`: the CDK reads the direction once at create, and the
 * `dir` it writes lands on the flex wrapper the panel is placed inside — so the
 * attribute alone would slide a `left` drawer to the physical right, and
 * re-applying the strategy is what cancels it.
 */
describe('WrDrawerManager follows a direction change while a drawer is open', () => {
  let manager: WrDrawerManager;
  let dir: Directionality;

  const setup = (): void => {
    TestBed.resetTestingModule();
    manager = TestBed.inject(WrDrawerManager);
    dir = TestBed.inject(Directionality);
  };

  /** What the CDK writes `dir` and `justify-content` on: the pane's wrapper. */
  const wrappers = (): HTMLElement[] =>
    [...document.querySelectorAll<HTMLElement>('.wr-drawer__panel')].map(p => p.parentElement!);

  /** A signal write is state, not an event: it lands on the next pass. */
  const flip = (next: Direction): void => {
    dir.valueSignal.set(next);
    TestBed.tick();
  };

  beforeEach(() => setup());

  afterEach(() => TestBed.resetTestingModule());

  it('rewrites the panel’s dir, so the content inside it mirrors with the page', () => {
    manager.open(Panel, { position: 'left' });
    TestBed.tick();
    expect(wrappers().map(w => w.getAttribute('dir'))).toEqual(['ltr']);

    flip('rtl');

    expect(wrappers().map(w => w.getAttribute('dir'))).toEqual(['rtl']);
  });

  it('keeps a left drawer on the physical left, which is what `position` promises', () => {
    manager.open(Panel, { position: 'left' });
    TestBed.tick();
    expect(wrappers()[0].style.justifyContent).toBe('flex-start');

    flip('rtl');

    // `flex-end` on an RTL row IS the physical left — the reposition is what
    // stops the attribute from carrying the panel across on its own.
    expect(wrappers()[0].style.justifyContent).toBe('flex-end');
  });

  it('follows on every drawer open at once, not only the last one', () => {
    manager.open(Panel, { position: 'left' });
    manager.open(Panel, { position: 'right' });
    TestBed.tick();

    flip('rtl');

    // The follower is per `OverlayRef`, because `open()` is: one installed for
    // the service would leave the drawer underneath rendering the old way.
    expect(wrappers().map(w => w.getAttribute('dir'))).toEqual(['rtl', 'rtl']);
  });

  it('gives a reopened drawer a follower of its own', () => {
    const first = manager.open(Panel, { position: 'left' });
    TestBed.tick();
    first.close();
    TestBed.tick();

    manager.open(Panel, { position: 'left' });
    TestBed.tick();
    flip('rtl');

    expect(wrappers().map(w => w.getAttribute('dir'))).toEqual(['rtl']);
  });
});

@Component({ template: '<input class="plain" /><input class="wanted" cdkFocusInitial />' })
class FieldPanel {}

describe('WrDrawerManager autoFocus', () => {
  let opener: HTMLButtonElement;

  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer__panel')!;
  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
    await new Promise(resolve => setTimeout(resolve));
  };
  const openWith = async (
    options: WrDrawerOptions = {},
    component: Type<unknown> = ButtonPanel
  ): Promise<WrDrawerRef<unknown>> => {
    opener.focus();
    const ref = TestBed.inject(WrDrawerManager).open(component, { closable: false, ...options });
    await settle();
    return ref;
  };

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    opener = document.body.appendChild(document.createElement('button'));
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    opener.remove();
    vi.restoreAllMocks();
  });

  it('focuses the panel by default', async () => {
    await openWith();
    expect(document.activeElement).toBe(panel());
    expect(panel().getAttribute('tabindex')).toBe('-1');
  });

  it('focuses the first tabbable element with "first-tabbable"', async () => {
    await openWith({ autoFocus: 'first-tabbable' });
    expect(document.activeElement).toBe(document.querySelector('.inside'));
  });

  it('leaves focus where it was with false', async () => {
    await openWith({ autoFocus: false });
    expect(document.activeElement).toBe(opener);
  });

  for (const mode of ['first-tabbable', 'dialog', false] as const) {
    for (const hasBackdrop of [true, false]) {
      it(`lets cdkFocusInitial win and returns focus on close, ${String(mode)}, backdrop ${hasBackdrop}`, async () => {
        const ref = await openWith({ autoFocus: mode, hasBackdrop }, FieldPanel);
        expect(document.activeElement).toBe(document.querySelector('.wanted'));
        ref.close();
        await settle();
        expect(document.activeElement).toBe(opener);
      });
    }

    it(`keeps a modal drawer's Tab inside, ${String(mode)}`, async () => {
      await openWith({ autoFocus: mode });
      const anchors = document.querySelectorAll<HTMLElement>('.cdk-focus-trap-anchor');
      anchors[anchors.length - 1].focus();
      expect(document.activeElement).toBe(document.querySelector('.inside'));
    });
  }

  it('draws no ring on the panel', () => {
    const css = compileSass("@use 'drawer/styles';");
    expect(css).toMatch(/\.wr-drawer-overlay:focus\s*\{[^}]*outline:\s*none/);
  });
});

@Component({
  imports: [WrDrawerClose],
  template: `<button type="button" class="cancel" wrDrawerClose>Cancel</button>`,
})
class CancelPanel {}

describe('WrDrawerRef.keepOpenWhile', () => {
  let manager: WrDrawerManager;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer__panel');
  const backdrop = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-backdrop')!;
  const dismiss = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('.wr-drawer__close')!;
  const cancel = (): HTMLButtonElement => panel()!.querySelector<HTMLButtonElement>('.cancel')!;
  const escape = (): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    panel()!.dispatchEvent(event);
    return event;
  };

  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };

  const open = async (options: WrDrawerOptions = {}): Promise<WrDrawerRef<CancelPanel, boolean>> => {
    const ref = manager.open<CancelPanel, boolean>(CancelPanel, options);
    await settle();
    return ref;
  };

  /** Each way the user dismisses a drawer, so every one is held and released by the same test. */
  const dismissals: readonly (readonly [string, () => void])[] = [
    ['Escape', () => void escape()],
    ['a backdrop click', () => backdrop().click()],
    ['the dismiss button', () => dismiss().click()],
    ['[wrDrawerClose]', () => cancel().click()],
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    manager = TestBed.inject(WrDrawerManager);
  });

  afterEach(() => TestBed.resetTestingModule());

  for (const [name, act] of dismissals) {
    it(`ignores ${name} while the source is true and closes on it once released`, async () => {
      const saving = signal(true);
      const ref = await open();
      ref.keepOpenWhile(saving);
      await settle();

      act();
      await settle();
      expect(panel()).toBeTruthy();

      saving.set(false);
      await settle();
      act();
      await settle();
      expect(panel()).toBeNull();
    });
  }

  it('holds from the moment the source turns true, before the next render', async () => {
    const saving = signal(false);
    const ref = await open();
    ref.keepOpenWhile(saving);
    await settle();

    saving.set(true);
    backdrop().click();
    dismiss().click();

    expect(panel()).toBeTruthy();
    // Still the drawer's key: nothing under it gets to act on the Escape.
    expect(escape().defaultPrevented).toBe(true);
    expect(panel()).toBeTruthy();
  });

  it('holds a drawer without a backdrop against Escape from inside it', async () => {
    const saving = signal(true);
    const ref = await open({ hasBackdrop: false });
    ref.keepOpenWhile(saving);
    await settle();
    cancel().focus();

    escape();
    expect(panel()).toBeTruthy();

    saving.set(false);
    await settle();
    escape();
    expect(panel()).toBeNull();
  });

  it('disables the dismiss button while held and enables it after', async () => {
    const saving = signal(false);
    const ref = await open();
    ref.keepOpenWhile(saving);
    await settle();
    expect(dismiss().disabled).toBe(false);

    saving.set(true);
    await settle();
    expect(dismiss().disabled).toBe(true);
    expect(panel()!.contains(dismiss())).toBe(true);

    saving.set(false);
    await settle();
    expect(dismiss().disabled).toBe(false);
  });

  it('moves focus to the panel when the dismiss button is disabled under it', async () => {
    const saving = signal(false);
    const ref = await open();
    ref.keepOpenWhile(saving);
    dismiss().focus();

    saving.set(true);
    await settle();

    expect(document.activeElement).toBe(panel());
  });

  for (const autoFocus of ['first-tabbable', false] as const) {
    it(`moves focus to a panel that had no tabindex, opened with autoFocus ${String(autoFocus)}`, async () => {
      const saving = signal(false);
      const ref = await open({ autoFocus });
      ref.keepOpenWhile(saving);
      dismiss().focus();

      saving.set(true);
      await settle();

      expect(document.activeElement).toBe(panel());
    });
  }

  it('cancels a click on a [wrDrawerClose] while held, so a link does not navigate', async () => {
    const saving = signal(true);
    const ref = await open();
    ref.keepOpenWhile(saving);
    await settle();
    const click = (): MouseEvent => {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      cancel().dispatchEvent(event);
      return event;
    };

    expect(click().defaultPrevented).toBe(true);
    expect(panel()).toBeTruthy();

    saving.set(false);
    await settle();
    expect(click().defaultPrevented).toBe(false);
  });

  it('marks a [wrDrawerClose] host aria-disabled while held, and never sets disabled on it', async () => {
    const saving = signal(true);
    const ref = await open();
    ref.keepOpenWhile(saving);
    await settle();

    expect(cancel().getAttribute('aria-disabled')).toBe('true');
    expect(cancel().classList.contains('wr-drawer-close--disabled')).toBe(true);
    expect(cancel().disabled).toBe(false);

    saving.set(false);
    await settle();

    expect(cancel().hasAttribute('aria-disabled')).toBe(false);
    expect(cancel().classList.contains('wr-drawer-close--disabled')).toBe(false);
  });

  it('still closes on the app’s own close() while held', async () => {
    const ref = await open();
    ref.keepOpenWhile(signal(true));
    await settle();

    ref.close(true);

    expect(panel()).toBeNull();
    await expect(ref.awaitClose()).resolves.toBe(true);
  });

  it('still closes on navigation while held', async () => {
    const ref = await open();
    ref.keepOpenWhile(signal(true));
    await settle();

    TestBed.inject(Location).go('/elsewhere');
    await settle();

    expect(panel()).toBeNull();
  });

  it('is held while any of several sources is true', async () => {
    const saving = signal(true);
    const uploading = signal(true);
    const ref = await open();
    ref.keepOpenWhile(saving);
    ref.keepOpenWhile(uploading);
    await settle();

    saving.set(false);
    await settle();
    escape();
    expect(panel()).toBeTruthy();
    expect(dismiss().disabled).toBe(true);

    uploading.set(false);
    await settle();
    expect(dismiss().disabled).toBe(false);
    escape();
    expect(panel()).toBeNull();
  });

  it('holds a drawer whose content calls it while constructing', async () => {
    const saving = signal(true);
    @Component({
      imports: [WrDrawerClose],
      template: `<button type="button" class="inner" wrDrawerClose>Cancel</button>`,
    })
    class Saving {
      constructor() {
        inject(WrDrawerRef).keepOpenWhile(saving);
      }
    }
    manager.open(Saving);
    await settle();

    expect(dismiss().disabled).toBe(true);
    panel()!.querySelector<HTMLButtonElement>('.inner')!.click();
    escape();
    expect(panel()).toBeTruthy();

    saving.set(false);
    await settle();
    escape();
    expect(panel()).toBeNull();
  });

  it("leaves an app-disabled button's own aria-disabled alone, held or not", async () => {
    const saving = signal(false);
    @Component({
      imports: [WrButton, WrDrawerClose],
      template: `<a wr-btn class="inner" disabled wrDrawerClose>Cancel</a>`,
    })
    class Saving {
      constructor() {
        inject(WrDrawerRef).keepOpenWhile(saving);
      }
    }
    manager.open(Saving);
    await settle();
    const inner = (): HTMLElement => panel()!.querySelector<HTMLElement>('.inner')!;

    expect(inner().getAttribute('aria-disabled')).toBe('true');
    saving.set(true);
    await settle();
    expect(inner().getAttribute('aria-disabled')).toBe('true');
    saving.set(false);
    await settle();
    expect(inner().getAttribute('aria-disabled')).toBe('true');
  });

  it('holds a drawer with no dismiss button', async () => {
    const ref = await open({ closable: false });
    ref.keepOpenWhile(signal(true));
    await settle();

    escape();
    backdrop().click();

    expect(panel()).toBeTruthy();
  });

  it('leaves a drawer that never calls it as it was', async () => {
    await open();

    expect(dismiss().disabled).toBe(false);
    expect(cancel().hasAttribute('aria-disabled')).toBe(false);
    escape();

    expect(panel()).toBeNull();
  });

  it('ignores the call on a closed drawer, and refuses a ref with no injector', async () => {
    const ref = await open();
    ref.close();

    expect(() => ref.keepOpenWhile(signal(true))).not.toThrow();
    expect(() => new WrDrawerRef<unknown, unknown>({} as never).keepOpenWhile(signal(true))).toThrow(
      /opened by WrDrawerManager/
    );
  });
});

describe('the dismiss button of a drawer', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('follows a language switched while it is open', async () => {
    const settle = async (): Promise<void> => {
      TestBed.tick();
      await Promise.resolve();
      await Promise.resolve();
      TestBed.tick();
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', 'de'], storageKey: null }),
        provideWrI18nStaticLoader({ en: { drawer: { close: 'Close it' } }, de: { drawer: { close: 'Schließen' } } }),
      ],
    });
    const service = TestBed.inject(WrDrawerManager);
    await settle();
    const ref = service.open(Panel);
    await settle();
    const button = (): string | null => document.querySelector('.wr-drawer__close')!.getAttribute('aria-label');
    expect(button()).toBe('Close it');

    TestBed.inject(WrI18n).use('de');
    await settle();
    expect(button()).toBe('Schließen');
    ref.close();

    const named = service.open(Panel, { closeLabel: 'Mine' });
    await settle();
    expect(button()).toBe('Mine');
    named.close();
  });
});

@Component({
  imports: [WrDrawerTitle, WrDrawerContent, WrDrawerFooter],
  template: `
    <form>
      <h2 wrDrawerTitle>Edit</h2>
      <div wrDrawerContent>Fields</div>
      <div wrDrawerFooter><button type="submit">Save</button></div>
    </form>
  `,
})
class FormPanel {}

describe('a form around the content and the footer of a service drawer', () => {
  it('is a bounded column, so the content scrolls', async () => {
    const ref = TestBed.inject(WrDrawerManager).open(FormPanel);
    await TestBed.inject(ApplicationRef).whenStable();

    const styles = matchedDeclarations(compileSass(`@use 'drawer/styles';`), document.querySelector('form')!);
    expect(styles.get('flex-direction')).toBe('column');
    expect(styles.get('min-height')).toBe('0');
    ref.close();
  });
});
