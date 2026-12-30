import { type Direction, Directionality } from '@angular/cdk/bidi';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrContextMenu } from './context-menu';
import { WrContextMenuDivider } from './context-menu-divider';
import { WrContextMenuItem } from './context-menu-item';
import { WrContextMenuPanel } from './context-menu-panel';
import { WrContextMenuItemHarness } from './testing/wr-context-menu-item-harness';

@Component({
  imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem, WrContextMenuDivider],
  template: `
    <!-- A plain div with no tabindex, which is the shape the directive's own
         example and every showcase demo ship: jsdom refuses focus() on one,
         exactly as a browser does, so the close has to make it focusable itself.
         The button is the control a Shift+F10 open comes from. -->
    <div class="target" [wrContextMenu]="menu" [wrContextMenuDisabled]="off()">
      Right-click me
      <button class="child" type="button">Open</button>
    </div>

    <wr-context-menu #menu>
      <wr-context-menu-item (click)="picked.set('cut')">Cut</wr-context-menu-item>
      <wr-context-menu-item [disabled]="copyDisabled()" (click)="picked.set('copy')">Copy</wr-context-menu-item>
      <wr-context-menu-divider />
      <wr-context-menu-item [submenu]="more">More</wr-context-menu-item>
    </wr-context-menu>

    <wr-context-menu #more>
      <wr-context-menu-item (click)="picked.set('nested')">Nested</wr-context-menu-item>
    </wr-context-menu>
  `,
})
class Host {
  readonly picked = signal<string | null>(null);
  readonly copyDisabled = signal(false);
  readonly off = signal(false);
}

/** The opt-in: the first item takes focus as the menu opens. */
@Component({
  imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem],
  template: `
    <div class="target" [wrContextMenu]="menu" wrContextMenuAutoFocus>
      <button class="child" type="button">Open</button>
    </div>
    <wr-context-menu #menu>
      <wr-context-menu-item>Cut</wr-context-menu-item>
      <wr-context-menu-item>Copy</wr-context-menu-item>
    </wr-context-menu>
  `,
})
class AutoFocusHost {}

/**
 * A context menu is the APG menu pattern delivered through an overlay, so what
 * has to hold is the ARIA shape (`role="menu"` owning `role="menuitem"`
 * children, each out of the tab order because the menu roves focus itself) and
 * the submenu contract: an item that opens one advertises `aria-haspopup` and
 * tracks `aria-expanded`, and Enter on it must OPEN rather than activate.
 *
 * Every panel lands in the CDK overlay container, so nothing is queried from
 * the fixture; that container belongs to the TestBed's root injector, so it
 * never outlives this file.
 */
describe('WrContextMenu', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const target = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.target')!;
  const menus = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="menu"]')];
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')];
  const itemFor = (label: string): HTMLElement | undefined =>
    items().find(i => (i.textContent ?? '').trim().includes(label));
  const picked = (): string | null => fixture.componentInstance.picked();

  const rightClick = (): void => {
    target().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  /** ArrowDown on the page, which walks into the open menu at its first item. */
  const walkIn = (): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  const press = (el: HTMLElement, key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  /**
   * Closing is deliberately deferred twice: a microtask so the consumer's own
   * `(click)` runs first, then 220 ms of exit animation during which the
   * directive holds the pane alive. Both have to be flushed before the DOM
   * reflects the close — `whenStable()` alone only covers the microtask.
   */
  const settle = async (): Promise<void> => {
    // Microtasks by hand, NOT `whenStable()`: under fake timers that call waits
    // on a timer the fake clock has frozen and the test simply hangs. Flushing
    // the queue and then advancing the clock does the same job without the
    // deadlock.
    await Promise.resolve();
    await Promise.resolve();
    fixture.detectChanges();
    vi.advanceTimersByTime(400);
    await Promise.resolve();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  /**
   * One handle cannot hold two closings.
   *
   * `closeOverlay()` keeps a pane alive for its 220ms exit animation, and
   * `onContextMenu` closes then immediately re-opens — so right-clicking faster
   * than the animation used to clear the PREVIOUS pane's dispose timer and
   * replace it with its own. Every pane but the last was then orphaned: an
   * `opacity: 0`, `pointer-events: auto` box with a live document scroll
   * listener and an undetached ref still registered with CDK's keyboard
   * dispatcher, which swallowed Escape for the whole page.
   */
  it('disposes every pane when re-opened faster than the exit animation', () => {
    for (let i = 0; i < 4; i++) {
      rightClick();
      vi.advanceTimersByTime(50);
    }
    // Close the last one and let every pending animation finish.
    press(menus()[0], 'Escape');
    vi.advanceTimersByTime(1000);
    fixture.detectChanges();

    expect(document.querySelectorAll('.wr-context-menu-overlay')).toHaveLength(0);
  });

  /**
   * A pane on its way out must stop hit-testing the moment it is dismissed.
   *
   * `opacity: 0` does not stop pointer events and `.cdk-overlay-pane` sets
   * `pointer-events: auto`, so for the whole 220 ms exit animation an invisible
   * menu used to swallow the next click — and a second click on the item just
   * picked re-ran the consumer's action.
   *
   * Asserted on the inline style the directive writes, not by clicking through
   * it: jsdom has no layout and no hit-testing, so a dispatched click reaches a
   * `pointer-events: none` element exactly as it reaches a live one.
   */
  it('stops the dismissed pane hit-testing while it fades out', () => {
    rightClick();
    const pane = document.querySelector<HTMLElement>('.wr-context-menu-overlay')!;
    expect(pane.style.pointerEvents).toBe('');

    press(menus()[0], 'Escape');
    // Mid-animation: still in the DOM, already inert.
    vi.advanceTimersByTime(50);
    fixture.detectChanges();

    expect(pane.isConnected).toBe(true);
    expect(pane.style.pointerEvents).toBe('none');
  });

  it('keeps the new menu open when an outside click reaches the pane still fading out', async () => {
    // Past the 200 ms guard, so the old pane's watcher is armed.
    rightClick();
    vi.advanceTimersByTime(250);
    press(menus()[0], 'Escape');
    rightClick();
    expect(document.querySelectorAll('.wr-context-menu-overlay')).toHaveLength(2);

    // Inside the new menu's own guard window, so it ignores the click; only the
    // old pane's watcher would act on it.
    for (const type of ['pointerdown', 'click']) {
      document.body.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, detail: 1 }));
    }
    await Promise.resolve();
    fixture.detectChanges();

    const fresh = [...document.querySelectorAll<HTMLElement>('.wr-context-menu-overlay')].at(-1)!;
    expect(fresh.style.pointerEvents).toBe('');
    expect(target().hasAttribute('aria-controls')).toBe(true);
  });

  it('takes its still-closing panes with it when the directive is destroyed', () => {
    rightClick();
    press(menus()[0], 'Escape');
    // Destroyed mid-animation: the timer that would have disposed the pane
    // belongs to a directive that is about to stop existing.
    fixture.destroy();
    vi.advanceTimersByTime(1000);

    expect(document.querySelectorAll('.wr-context-menu-overlay')).toHaveLength(0);
  });

  it('renders nothing until the target is right-clicked', () => {
    expect(menus()).toHaveLength(0);

    rightClick();
    expect(menus()).toHaveLength(1);
  });

  it('suppresses the browser menu so its own can show', () => {
    const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
    target().dispatchEvent(event);
    fixture.detectChanges();

    expect(event.defaultPrevented).toBe(true);
  });

  describe('wrContextMenuDisabled', () => {
    it('leaves the right click to the browser and opens nothing', () => {
      fixture.componentInstance.off.set(true);
      fixture.detectChanges();

      const event = new MouseEvent('contextmenu', { bubbles: true, cancelable: true });
      target().dispatchEvent(event);
      fixture.detectChanges();

      expect(event.defaultPrevented).toBe(false);
      expect(menus()).toHaveLength(0);
      expect(target().classList.contains('wr-context-menu-host--disabled')).toBe(true);
    });

    it('does not open on a long press, which opens it otherwise', () => {
      vi.useFakeTimers();
      try {
        const hold = (): void => {
          const down = new Event('pointerdown', { bubbles: true });
          Object.assign(down, { pointerType: 'touch', isPrimary: true, clientX: 0, clientY: 0, pageX: 0, pageY: 0 });
          target().dispatchEvent(down);
          vi.advanceTimersByTime(2000);
          fixture.detectChanges();
        };

        fixture.componentInstance.off.set(true);
        fixture.detectChanges();
        hold();
        expect(menus()).toHaveLength(0);

        fixture.componentInstance.off.set(false);
        fixture.detectChanges();
        hold();
        expect(menus()).toHaveLength(1);
      } finally {
        vi.useRealTimers();
      }
    });

    it('closes an open menu, and opens again once it is back on', () => {
      rightClick();
      expect(target().getAttribute('aria-controls')).not.toBeNull();

      fixture.componentInstance.off.set(true);
      fixture.detectChanges();
      expect(target().getAttribute('aria-controls')).toBeNull();

      fixture.componentInstance.off.set(false);
      fixture.detectChanges();
      expect(target().classList.contains('wr-context-menu-host--disabled')).toBe(false);
      rightClick();
      expect(target().getAttribute('aria-controls')).not.toBeNull();
    });
  });

  it('builds a menu that owns menuitems', () => {
    rightClick();

    expect(menus()[0].getAttribute('role')).toBe('menu');
    expect(items().length).toBeGreaterThanOrEqual(3);
    expect(items().every(i => i.closest('[role="menu"]') !== null)).toBe(true);
  });

  it('points the target at the menu it opened, and lets go on close', async () => {
    rightClick();

    // The pane is portalled into the overlay container, so nothing nests the
    // menu under the target — this reference is the only link between them.
    expect(target().getAttribute('aria-controls')).toBe(menus()[0].id);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();

    expect(target().hasAttribute('aria-controls')).toBe(false);
  });

  it('keeps every item out of the tab order, since the menu roves focus', () => {
    rightClick();

    // A menu that is also a row of tab stops makes Tab walk the items instead
    // of leaving the menu, which is the opposite of the pattern.
    expect(items().every(i => i.getAttribute('tabindex') === '-1')).toBe(true);
  });

  it('activates an item and closes', async () => {
    rightClick();
    itemFor('Cut')!.click();
    await settle();

    expect(picked()).toBe('cut');
    expect(menus()).toHaveLength(0);
  });

  it('activates from the keyboard too', async () => {
    rightClick();
    press(itemFor('Cut')!, 'Enter');
    await settle();

    expect(picked()).toBe('cut');
  });

  it('says a disabled item is disabled, and refuses the keyboard', async () => {
    fixture.componentInstance.copyDisabled.set(true);
    fixture.detectChanges();
    rightClick();

    const copy = itemFor('Copy')!;
    expect(copy.getAttribute('aria-disabled')).toBe('true');

    // Keyboard activation is refused in code. The POINTER path is refused by
    // `pointer-events: none` on the disabled modifier, which a dispatched
    // `.click()` bypasses by definition — so asserting it here would be
    // asserting jsdom, not the component.
    press(copy, 'Enter');
    await settle();

    expect(picked()).toBeNull();
  });

  it('marks a divider as presentation, not as an item', () => {
    rightClick();

    const divider = document.querySelector('wr-context-menu-divider')!;
    // Counted as a menuitem it becomes "4 of 5" in every announcement and a
    // stop the roving cursor has to skip.
    expect(divider.getAttribute('role')).not.toBe('menuitem');
  });

  /**
   * The rows are `tabindex="-1"` and the pane is not a tab stop, so if the menu
   * does not move the keyboard in, nothing else can: a keyboard user saw a
   * `role="menu"` they could not enter, navigate or activate, and only Escape
   * answered — the dispatcher routes that one regardless of focus.
   *
   * The keys go to `document.body` rather than to an item, which is the honest
   * shape: CDK's keyboard dispatcher is a single body-level listener that hands
   * the event to the topmost overlay, and dispatching AT a row would prove
   * nothing about where the cursor was.
   */
  describe('keyboard', () => {
    const focused = (): string => (document.activeElement?.textContent ?? '').trim();
    const type = (key: string): void => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
    };

    it('leaves focus where it was when the menu opens', () => {
      expect(document.activeElement).toBe(document.body);
      rightClick();
      expect(document.activeElement).toBe(document.body);
      type('Escape');
      vi.advanceTimersByTime(400);

      // Shift+F10 and the Menu key fire `contextmenu` at the focused control.
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();
      child.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      expect(menus()).toHaveLength(1);
      expect(document.activeElement).toBe(child);
    });

    it('walks in from anywhere on the page: ArrowDown at the first item, ArrowUp at the last', () => {
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();
      rightClick();

      const down = press(child, 'ArrowDown');
      expect(down.defaultPrevented).toBe(true);
      expect(focused()).toBe('Cut');

      type('Escape');
      expect(document.activeElement).toBe(child);
      vi.advanceTimersByTime(400);

      rightClick();
      press(child, 'ArrowUp');
      expect(focused()).toBe('More');
    });

    it('asks for a visible ring on the item an arrow moves to', () => {
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();
      rightClick();
      const focus = vi.spyOn(items()[0], 'focus');

      press(child, 'ArrowDown');

      expect(focus).toHaveBeenCalledWith({ focusVisible: true });
      expect(document.activeElement).toBe(items()[0]);
    });

    it('jumps to an item by a letter typed outside the menu', () => {
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();
      rightClick();

      expect(press(child, 'm').defaultPrevented).toBe(true);
      expect(focused()).toBe('More');
    });

    it('leaves an Escape that belongs to an input method alone', async () => {
      rightClick();
      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true })
      );
      await settle();
      expect(menus()).toHaveLength(1);
    });

    it('closes on Escape and on Tab without moving focus that never entered', async () => {
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();
      rightClick();
      type('Escape');
      await settle();
      expect(menus()).toHaveLength(0);
      expect(document.activeElement).toBe(child);

      rightClick();
      expect(press(child, 'Tab').defaultPrevented).toBe(false);
      await settle();
      expect(menus()).toHaveLength(0);
      expect(document.activeElement).toBe(child);
    });

    it('focuses the first item as the menu opens under wrContextMenuAutoFocus', async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(AutoFocusHost) as unknown as typeof fixture;
      fixture.detectChanges();
      // The static, prefixed input leaves no native `autofocus` on the consumer's element.
      expect(target().hasAttribute('autofocus')).toBe(false);
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();

      rightClick();
      expect(document.activeElement).toBe(itemFor('Cut'));

      type('Escape');
      await settle();
      expect(document.activeElement).toBe(child);
    });

    it('roves the cursor with the arrows, Home and End', () => {
      rightClick();

      type('ArrowDown');
      expect(focused()).toBe('Cut');
      type('ArrowDown');
      expect(focused()).toBe('Copy');

      type('End');
      expect(focused()).toBe('More');

      // Both ends wrap, the way a menu cursor does.
      type('ArrowDown');
      expect(focused()).toBe('Cut');

      type('ArrowUp');
      expect(focused()).toBe('More');

      type('Home');
      expect(focused()).toBe('Cut');
    });

    it('steps over a disabled row rather than parking on it', () => {
      fixture.componentInstance.copyDisabled.set(true);
      fixture.detectChanges();
      rightClick();

      type('ArrowDown');
      type('ArrowDown');

      // Copy sits between them and cannot be activated, so it is not a stop.
      expect(focused()).toBe('More');
    });

    /**
     * The target is a plain `<div>` — the shape the docs ship — and `focus()` on
     * an element that is not a focusable area does nothing at all, so the
     * handback used to miss silently: the caret stayed in the disposing pane and
     * then fell to `<body>`, which is the outcome it exists to prevent. The
     * trigger is lent a `tabindex="-1"` for the call.
     */
    it('hands the keyboard back to the target when the menu closes', async () => {
      rightClick();
      walkIn();
      expect(document.activeElement).toBe(itemFor('Cut'));

      type('Escape');
      await settle();

      // Otherwise the caret is stranded on `<body>` once the pane is disposed and
      // the next Tab restarts at the top of the document.
      expect(document.activeElement).toBe(target());
    });

    it('gives the borrowed tabindex back when the target loses focus', async () => {
      rightClick();
      walkIn();
      type('Escape');
      await settle();
      expect(target().getAttribute('tabindex')).toBe('-1');

      // A permanent one would make every right-clickable region a tab stop,
      // which is the consumer's call to make and not the library's.
      const elsewhere = document.createElement('input');
      document.body.appendChild(elsewhere);
      elsewhere.focus();

      expect(target().hasAttribute('tabindex')).toBe(false);
      elsewhere.remove();
    });

    /**
     * A context menu hangs on a REGION, and Shift+F10 / the Menu key fires
     * `contextmenu` at whatever control inside it the user was on — so that
     * control, not the wrapper, is where their place in the page is.
     */
    it('returns the caret to the control the menu was opened from', async () => {
      const child = target().querySelector<HTMLElement>('.child')!;
      child.focus();

      child.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      walkIn();
      expect(document.activeElement).toBe(itemFor('Cut'));

      type('Escape');
      await settle();

      expect(document.activeElement).toBe(child);
      // The wrapper was focusable all along through its child, so nothing had to
      // be lent to it.
      expect(target().hasAttribute('tabindex')).toBe(false);
    });

    /**
     * CDK removes an overlay from its keyboard dispatcher on `detach()` /
     * `dispose()`, and the dispose is 220 ms of exit animation away — while the
     * dispatcher stops at the topmost overlay that still has a keydown
     * subscriber. So a dismissed menu went on eating every key on the page.
     */
    it('lets go of the page keyboard the moment it is dismissed', () => {
      rightClick();
      const pane = document.querySelector<HTMLElement>('.wr-context-menu-overlay')!;

      type('Escape');
      vi.advanceTimersByTime(50);
      fixture.detectChanges();
      // Mid-animation: still in the DOM, and no longer listening.
      expect(pane.isConnected).toBe(true);

      const arrow = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true });
      document.body.dispatchEvent(arrow);

      // Unhandled, so the page scrolls as the user asked…
      expect(arrow.defaultPrevented).toBe(false);
      // …and the caret is not yanked onto a row of an invisible menu.
      expect(pane.contains(document.activeElement)).toBe(false);
    });

    it('leaves the caret alone when the menu never had it', async () => {
      rightClick();
      // Escape reaches this overlay from anywhere on the page — the dispatcher
      // routes by stacking order, not by focus — so a menu nobody is in must not
      // pull the caret out of the field they are.
      const elsewhere = document.createElement('input');
      document.body.appendChild(elsewhere);
      elsewhere.focus();

      type('Escape');
      await settle();

      expect(document.activeElement).toBe(elsewhere);
      elsewhere.remove();
    });
  });

  it('closes on Escape', async () => {
    rightClick();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();

    expect(menus()).toHaveLength(0);
  });

  describe('submenus', () => {
    it('advertises the submenu on the item that owns it', () => {
      rightClick();
      const more = itemFor('More')!;

      expect(more.getAttribute('aria-haspopup')).toBe('menu');
      expect(more.getAttribute('aria-expanded')).toBe('false');
      // A plain item must not claim one.
      expect(itemFor('Cut')!.getAttribute('aria-haspopup')).toBeNull();
    });

    it('opens on the right arrow and reports itself expanded', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();

      expect(menus().length).toBeGreaterThanOrEqual(2);
      expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('true');
    });

    it('opens on Enter rather than activating the parent item', async () => {
      rightClick();
      press(itemFor('More')!, 'Enter');
      await settle();

      // Enter on a parent has to mean "go in". Activating it would close the
      // whole menu and the submenu would be unreachable from the keyboard.
      expect(menus().length).toBeGreaterThanOrEqual(2);
      expect(picked()).toBeNull();
    });

    it('closes the submenu on the left arrow', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();
      expect(menus().length).toBeGreaterThanOrEqual(2);

      press(itemFor('More')!, 'ArrowLeft');
      await settle();

      expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('false');
    });

    it('walks the cursor into the submenu, and the back arrow walks it out', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();

      // A submenu whose pane is up but whose rows nothing can reach is the same
      // dead end the root menu used to be.
      expect(document.activeElement).toBe(itemFor('Nested'));

      // Sent at the body, so it is the submenu's own overlay that answers — the
      // dispatcher hands the key to the topmost pane, which is the level the
      // user is on.
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(document.activeElement).toBe(itemFor('More'));
      expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('false');
    });

    it('closes only the submenu on Escape, leaving the root menu up', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      // One level per press, the APG rule for a submenu.
      expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('false');
      expect(target().getAttribute('aria-controls')).not.toBeNull();
      expect(document.activeElement).toBe(itemFor('More'));
    });

    it('closes the whole chain on Tab', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();
      expect(menus()).toHaveLength(2);

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true }));
      await settle();

      expect(menus()).toHaveLength(0);
    });

    it('leaves the cursor where it was when hover opens the submenu', async () => {
      rightClick();
      walkIn();
      expect(document.activeElement).toBe(itemFor('Cut'));

      itemFor('More')!.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      // Sweeping the pointer across a row shows its submenu; it must not yank the
      // keyboard out of wherever the user had it.
      expect(menus().length).toBeGreaterThanOrEqual(2);
      expect(document.activeElement).toBe(itemFor('Cut'));
    });

    /**
     * CDK's dispatcher routes a key by stacking order, not by focus, so a
     * hover-opened submenu is handed every keydown while the caret is still on
     * the root row the pointer swept off. Aimed at its own pane, the navigation
     * saw an `activeElement` it does not own (index -1) and opened at its first
     * row — the arrows silently changed level under a keyboard user.
     */
    it('walks the level the caret is on while a hover-opened submenu is up', async () => {
      rightClick();
      walkIn();
      itemFor('More')!.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();
      expect(menus().length).toBeGreaterThanOrEqual(2);
      expect(document.activeElement).toBe(itemFor('Cut'));

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      // 'Copy', the next ROOT row — not 'Nested', the submenu's first.
      expect(document.activeElement).toBe(itemFor('Copy'));
    });

    it('closes a hover-opened submenu on Escape without moving the caret', async () => {
      rightClick();
      walkIn();
      itemFor('More')!.dispatchEvent(new MouseEvent('mouseenter'));
      await settle();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('false');
      // The row that owns a pointer-opened submenu is not where the keyboard is.
      expect(document.activeElement).toBe(itemFor('Cut'));
    });

    it('activating a nested item closes everything', async () => {
      rightClick();
      press(itemFor('More')!, 'ArrowRight');
      await settle();

      itemFor('Nested')!.click();
      await settle();

      expect(picked()).toBe('nested');
      expect(menus()).toHaveLength(0);
    });
  });
});

/**
 * ⚠️ Half of this one is unobservable here.
 *
 * The menu hangs off the POINTER, which is not an element, and it used to be
 * pinned with a bare `GlobalPositionStrategy` carrying the raw `pageX`/`pageY`
 * written straight onto the pane. Nothing measured the menu against the
 * viewport, so it never flipped: measured in Chromium at 1280x900, a right-click
 * 6px above a card's bottom edge (viewport y=874) put the 160x117 pane at
 * y=874 — 91px past the fold, with two of the three rows entirely off-screen and
 * `document.elementFromPoint` returning null at their centres. At the card's
 * bottom-RIGHT corner it also overflowed 87px sideways and all three were gone.
 * With the flexible strategy the same two clicks land the pane at y=757
 * (`bottom: 26px`) and x=1047 (`right: 73px`), fully inside the viewport, every
 * row hit-testable.
 *
 * jsdom lays nothing out — every rect is 0x0 and there is no viewport to
 * overflow — so the flip itself cannot be asserted here. What CAN be: WHICH
 * strategy is positioning the pane, which each one stamps on the overlay's host
 * element, and that is the whole of the difference.
 */
describe('WrContextMenu placement', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLElement>('.target')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('anchors the pane with a flexible strategy, not a global one', () => {
    const pane = document.querySelector<HTMLElement>('.wr-context-menu-overlay')!;
    const host = pane.parentElement!;

    expect(host.classList.contains('cdk-overlay-connected-position-bounding-box')).toBe(true);
    expect(host.classList.contains('cdk-global-overlay-wrapper')).toBe(false);
  });

  it('leaves the pane geometry to CDK instead of neutralising a global strategy', () => {
    const pane = document.querySelector<HTMLElement>('.wr-context-menu-overlay')!;

    // A global strategy positions with MARGINS, which the old model had to zero
    // out by hand before writing its own `top`/`left`. A connected strategy sets
    // the offsets directly and resets them on every apply, so a margin parked
    // here by the directive would silently displace every re-anchor.
    expect(pane.style.margin).toBe('');
  });
});

/**
 * Submenu panes mirror with the reading direction — the CDK flips their placement
 * — so the arrow that walks INTO a submenu is the one pointing the way the menu
 * cascades. Under `dir="rtl"` that is ArrowLeft, and the LTR twins of these two
 * cases are 'opens on the right arrow' and 'closes the submenu on the left arrow'
 * above.
 */
describe('WrContextMenu under dir="rtl"', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const target = (): HTMLElement => root().querySelector<HTMLElement>('.wr-context-menu-host')!;
  const menus = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-context-menu')];
  const itemFor = (label: string): HTMLElement | undefined =>
    [...document.querySelectorAll<HTMLElement>('.wr-context-menu-item')].find(i => i.textContent?.trim() === label);

  const rightClick = (): void => {
    target().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, button: 2 }));
    fixture.detectChanges();
  };
  const press = (el: HTMLElement, key: string): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const settle = async (): Promise<void> => {
    vi.advanceTimersByTime(400);
    await Promise.resolve();
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: Directionality, useValue: { value: 'rtl', change: new Subject<Direction>() } }],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('opens the submenu on the left arrow, which is the way it cascades', async () => {
    rightClick();
    press(itemFor('More')!, 'ArrowLeft');
    await settle();

    expect(menus().length).toBeGreaterThanOrEqual(2);
    expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('true');
  });

  it('closes it again on the right arrow', async () => {
    rightClick();
    press(itemFor('More')!, 'ArrowLeft');
    await settle();
    expect(menus().length).toBeGreaterThanOrEqual(2);

    press(itemFor('More')!, 'ArrowRight');
    await settle();

    expect(itemFor('More')!.getAttribute('aria-expanded')).toBe('false');
  });
});

/**
 * Every pane in the chain is its own overlay, and each froze the reading
 * direction when it was created: the CDK captures it as a string, writes it as
 * the host's `dir` on attach and never looks again. So a flip while the menu is
 * open has to reach both levels, and they fail differently.
 *
 * The ROOT hangs off the pointer, which is a physical point — its whole
 * dependence is `overlayX: 'start'`, the corner the menu grows from, and only a
 * re-apply re-resolves it. (Not the scroll `sync`, which deliberately replays
 * the corner already chosen.) The SUBMENU also carries a ±4px `offsetX`, which
 * the item mirrors by hand because the CDK adds it to the final PHYSICAL x — so
 * an unmirrored gap becomes an overlap over the row the pane hangs off, while
 * `onSubmenuKeydown`, reading `Directionality` live, has already swapped the
 * arrow that steps back out.
 */
describe('WrContextMenu across a direction flip', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let ambient: Directionality;

  const target = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.target')!;
  const rootPane = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('.wr-context-menu-overlay:not(.wr-context-menu-overlay--submenu)');
  const submenuPane = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('.wr-context-menu-overlay--submenu');
  const itemFor = (label: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('.wr-context-menu-item')].find(i => i.textContent?.trim() === label)!;

  /**
   * The root asks for no flexible dimensions, so the CDK writes it an EXACT
   * position and the pane's own `left` / `right` is the corner it grew from.
   */
  const rootPlacement = (): Record<string, string | null> => ({
    dir: rootPane()!.parentElement!.getAttribute('dir'),
    left: rootPane()!.style.left,
    right: rootPane()!.style.right,
  });

  /**
   * The submenu goes through the bounding box, which is pinned to one physical
   * edge, and carries its mirrored `offsetX` as the pane's own transform.
   */
  const submenuPlacement = (): Record<string, string | null> => ({
    dir: submenuPane()!.parentElement!.getAttribute('dir'),
    left: submenuPane()!.parentElement!.style.left,
    right: submenuPane()!.parentElement!.style.right,
    offset: submenuPane()!.style.transform,
  });

  const rightClick = (): void => {
    target().dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  const press = (el: HTMLElement, key: string): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  const flipTo = (direction: Direction): void => {
    ambient.valueSignal.set(direction);
    fixture.detectChanges();
  };

  /** A dismissed pane lingers 220 ms for its exit animation before it is disposed. */
  const settle = (): void => {
    vi.advanceTimersByTime(400);
    fixture.detectChanges();
  };

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.resetTestingModule();
    ambient = TestBed.inject(Directionality);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('grows the open menu from the other corner', () => {
    rightClick();
    expect(rootPlacement()).toEqual({ dir: 'ltr', left: '0px', right: '' });

    flipTo('rtl');

    // A native context menu opens away from the edge the reading starts at, and
    // that edge has just moved. `setDirection()` alone would rewrite the
    // attribute and leave the pane pinned to the left of the cursor.
    expect(rootPlacement()).toEqual({ dir: 'rtl', left: '', right: '0px' });
  });

  it('re-mirrors the gap an open submenu keeps from its row', () => {
    rightClick();
    press(itemFor('More'), 'ArrowRight');
    expect(submenuPlacement()).toEqual({ dir: 'ltr', left: '0px', right: 'auto', offset: 'translateX(4px)' });

    flipTo('rtl');

    // The sign is the assertion. The pane has moved to the other side of the
    // row, so the 4px it holds clear has to point the other way with it — and
    // nothing in the CDK mirrors an `offsetX`.
    expect(submenuPlacement()).toEqual({ dir: 'rtl', left: 'auto', right: '0px', offset: 'translateX(-4px)' });
  });

  it('follows the whole chain, not just the pane on top', () => {
    rightClick();
    press(itemFor('More'), 'ArrowRight');

    flipTo('rtl');

    // The submenu is the newest overlay and the one the keyboard dispatcher
    // talks to; the root underneath it is just as visible and just as wrong if
    // it is left behind.
    expect([rootPane()!.parentElement!.getAttribute('dir'), submenuPane()!.parentElement!.getAttribute('dir')]).toEqual(
      ['rtl', 'rtl']
    );
  });

  it('gives a reopened menu a follower of its own', () => {
    rightClick();
    press(itemFor('Cut'), 'Escape');
    settle();
    expect(rootPane()).toBeNull();

    // `dispose()` nulls the element `setDirection()` writes through, so a
    // follower left behind by the pane that closed throws on this line.
    flipTo('rtl');
    rightClick();
    flipTo('ltr');

    expect(rootPlacement()).toEqual({ dir: 'ltr', left: '0px', right: '' });
  });
});

/**
 * The trigger exports itself as `wrContextMenuTrigger`, NOT `wrContextMenu`: the
 * panel component already owns the plain name, which is what `<wr-context-menu #menu>`
 * hands back. This pins the two apart — a shared `exportAs` compiles, and would only
 * misfire on an element carrying both.
 */
describe('WrContextMenu template reference', () => {
  @Component({
    imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem],
    template: `
      <div [wrContextMenu]="menu" #trigger="wrContextMenuTrigger">Right-click</div>
      <wr-context-menu #menu="wrContextMenu">
        <wr-context-menu-item>Copy</wr-context-menu-item>
      </wr-context-menu>
    `,
  })
  class ExportHost {
    readonly trigger = viewChild.required<WrContextMenu>('trigger');
    readonly panel = viewChild.required<WrContextMenuPanel>('menu');
  }

  it('publishes the trigger and the panel under different names', () => {
    TestBed.resetTestingModule();

    const fixture = TestBed.createComponent(ExportHost);
    fixture.detectChanges();

    expect(fixture.componentInstance.trigger()).toBeInstanceOf(WrContextMenu);
    expect(fixture.componentInstance.panel()).toBeInstanceOf(WrContextMenuPanel);

    fixture.destroy();
  });
});

/**
 * Only the inner `<div role="menu">` of `<wr-context-menu>` is portalled into
 * the overlay — the host element stays behind at `display: none` — so a class
 * written on the tag never travels with it. Putting the input on the PANEL
 * rather than on the trigger is what makes one name cover a whole cascade:
 * every submenu is its own `<wr-context-menu>`, so each takes its own.
 */
describe('WrContextMenu panelClass', () => {
  @Component({
    imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem],
    template: `
      <div class="target" [wrContextMenu]="menu">Right-click me</div>

      <wr-context-menu #menu panelClass="w-64 shadow-xl">
        <wr-context-menu-item [submenu]="more">More</wr-context-menu-item>
      </wr-context-menu>

      <wr-context-menu #more panelClass="w-40">
        <wr-context-menu-item>Nested</wr-context-menu-item>
      </wr-context-menu>
    `,
  })
  class PanelClassHost {}

  let fixture: ReturnType<typeof TestBed.createComponent<PanelClassHost>>;

  const menus = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="menu"]')];

  const rightClick = (): void => {
    (fixture.nativeElement as HTMLElement)
      .querySelector<HTMLElement>('.target')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(PanelClassHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    fixture.detectChanges();
  });

  it('puts the classes on the menu box that is portalled, beside its own', () => {
    rightClick();

    const [root] = menus();
    expect(root.classList.contains('wr-context-menu')).toBe(true);
    expect(root.classList.contains('w-64')).toBe(true);
    expect(root.classList.contains('shadow-xl')).toBe(true);
  });

  it('leaves nothing on the host element, which never moves', () => {
    rightClick();

    const host = (fixture.nativeElement as HTMLElement).querySelector('wr-context-menu');
    expect(host?.classList.contains('w-64')).toBe(false);
  });

  it('gives a submenu its own, with no plumbing from the trigger', async () => {
    rightClick();
    const more = [...document.querySelectorAll<HTMLElement>('[role="menuitem"]')].find(i =>
      (i.textContent ?? '').includes('More')
    )!;
    more.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    const [root, submenu] = menus();
    expect(root.classList.contains('w-64')).toBe(true);
    expect(submenu.classList.contains('w-40')).toBe(true);
    expect(submenu.classList.contains('w-64')).toBe(false);
  });
});

describe('WrContextMenuItem end slot', () => {
  @Component({
    imports: [WrContextMenu, WrContextMenuPanel, WrContextMenuItem],
    template: `
      <div class="target" [wrContextMenu]="menu">Right-click me</div>
      <wr-context-menu #menu>
        <wr-context-menu-item>Copy<kbd wrContextMenuItemEnd>Ctrl C</kbd></wr-context-menu-item>
        <wr-context-menu-item>Paste</wr-context-menu-item>
      </wr-context-menu>
    `,
  })
  class EndHost {}

  it('puts the marked content after the label, and leaves a plain row empty there', async () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(EndHost);
    await fixture.whenStable();
    (fixture.nativeElement as HTMLElement)
      .querySelector('.target')!
      .dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
    await fixture.whenStable();

    const [copy, paste] = [...document.querySelectorAll('.wr-context-menu-item')];
    expect(copy.querySelector('.wr-context-menu-item__label')!.textContent.trim()).toBe('Copy');
    expect(copy.querySelector('.wr-context-menu-item__end > kbd')!.textContent).toBe('Ctrl C');
    const [first] =
      await TestbedHarnessEnvironment.documentRootLoader(fixture).getAllHarnesses(WrContextMenuItemHarness);
    expect(await first.getEndText()).toBe('Ctrl C');
    expect(paste.querySelector('.wr-context-menu-item__end')!.matches(':empty')).toBe(true);
    fixture.destroy();
  });
});
