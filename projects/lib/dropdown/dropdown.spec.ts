import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Directionality } from '@angular/cdk/bidi';
import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { WR_ANCHORED_FALLBACKS, WR_ANCHORED_POSITIONS } from 'ngwr/overlay';
import { wrNoteFocusReturn, wrRestoreFocus } from 'ngwr/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrDropdown } from './dropdown';
import { WrDropdownDivider } from './dropdown-divider';
import { WrDropdownItem } from './dropdown-item';
import { WrDropdownMenu } from './dropdown-menu';
import { type WrDropdownPosition, type WrDropdownTrigger, wrDropdownPositions } from './types';

/**
 * The menu is a CDK overlay rendered from a template portal, so it lands in the
 * overlay container rather than in the fixture — every query for an item goes
 * through the document. That container belongs to the TestBed's root injector, so
 * it never outlives this file.
 */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" id="account-actions" [wrDropdown]="menu" [trigger]="how()">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item (click)="picked.push('copy')">Copy</wr-dropdown-item>
      <wr-dropdown-item [disabled]="true" (click)="picked.push('delete')">Delete</wr-dropdown-item>
      <wr-dropdown-item (click)="picked.push('rename')">Rename</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class Host {
  readonly how = signal<WrDropdownTrigger>('click');
  readonly picked: string[] = [];
}

/** A handler that closes the menu itself, as every consumer did before items closed it. */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" #d="wrDropdown" [wrDropdown]="menu" (closed)="closes = closes + 1">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item (click)="d.close()">Copy</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class SelfClosingHost {
  closes = 0;
}

/** A handler that takes its own row out of the document before it returns. */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item (click)="drop($event)">Dismiss</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class RowRemovingHost {
  drop(event: Event): void {
    (event.currentTarget as HTMLElement).remove();
  }
}

/** The opt-in: the first item takes focus on open. */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" wrDropdownAutoFocus [wrDropdown]="menu" [trigger]="how()">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Copy</wr-dropdown-item>
      <wr-dropdown-item>Rename</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class AutoFocusHost {
  readonly how = signal<WrDropdownTrigger>('click');
}

/** Same menu, on a trigger the consumer gave no `id` of their own. */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Copy</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class UnnamedHost {}

/**
 * The two ways an `id` can arrive from a BINDING rather than as a literal
 * attribute. A static `id=""` is on the element before a directive is even
 * constructed; these are not, and the directive used to read the element in its
 * constructor and then write its generated fallback over both. An interpolated
 * `id="{{ … }}"` needs no third case — Angular compiles it to the property
 * binding the first button already covers.
 */
@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" [id]="name()" [wrDropdown]="menu">Property</button>
    <button type="button" [attr.id]="name() + '-attr'" [wrDropdown]="menu">Attribute</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Copy</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class BoundIdHost {
  readonly name = signal('account-actions');
}

describe('WrDropdown', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const trigger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
  const menu = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dropdown-menu');
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-dropdown-item')];

  const click = (el: HTMLElement): void => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
  };

  const key = (el: EventTarget, name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    el.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('advertises a menu button before anything is open', () => {
    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().hasAttribute('aria-controls')).toBe(false);
    expect(trigger().classList.contains('wr-dropdown-trigger')).toBe(true);
    expect(menu()).toBeNull();
  });

  it("leaves the consumer's own id on their own element", () => {
    // The trigger belongs to the consumer. Overwriting its `id` broke `<label for>`,
    // `getElementById` and any `aria-labelledby` aimed at that button — and the id
    // exists only so the menu has something to name itself after, which the
    // consumer's own value does just as well.
    expect(trigger().getAttribute('id')).toBe('account-actions');

    click(trigger());
    expect(menu()!.getAttribute('aria-labelledby')).toBe('account-actions');
  });

  it('generates an id only when the trigger has none', () => {
    const bare = TestBed.createComponent(UnnamedHost);
    bare.detectChanges();
    const button = (bare.nativeElement as HTMLElement).querySelector('button')!;
    expect(button.getAttribute('id')).toMatch(/^wr-dropdown-trigger-\d+$/);
    bare.destroy();
  });

  it('leaves a BOUND id alone too, in both of its forms', () => {
    // The half that was still overwritten. A static `id="…"` is on the element
    // before a directive is constructed and so was already honoured; `[id]` and
    // `[attr.id]` land with the rest of the template's bindings, which is after
    // construction — so the constructor
    // read an empty string, took the generated fallback, and the host binding
    // then wrote that fallback over the value the template had just set. The
    // static form surviving is what made it look like a naming convention.
    const bound = TestBed.createComponent(BoundIdHost);
    bound.detectChanges();
    const root = bound.nativeElement as HTMLElement;

    expect([...root.querySelectorAll('button')].map(b => b.getAttribute('id'))).toEqual([
      'account-actions',
      'account-actions-attr',
    ]);
    bound.destroy();
  });

  it('follows a bound id when it changes, and names the menu after it', () => {
    // A generated fallback that had won once would stay won: the id has to be
    // read on every pass, not decided once.
    const bound = TestBed.createComponent(BoundIdHost);
    bound.detectChanges();
    const root = bound.nativeElement as HTMLElement;
    const first = root.querySelector<HTMLButtonElement>('button')!;

    bound.componentInstance.name.set('row-7');
    bound.detectChanges();
    expect(first.getAttribute('id')).toBe('row-7');

    first.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    bound.detectChanges();
    expect(document.querySelector('.wr-dropdown-menu')!.getAttribute('aria-labelledby')).toBe('row-7');
    bound.destroy();
  });

  it('opens on click and wires the menu to the trigger', () => {
    click(trigger());

    expect(menu()).not.toBeNull();
    expect(menu()!.getAttribute('role')).toBe('menu');
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(trigger().getAttribute('aria-controls')).toBe(menu()!.getAttribute('id'));
  });

  it('closes again on a second click', () => {
    click(trigger());
    click(trigger());
    expect(menu()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens from the keyboard the way a menu button should', () => {
    for (const name of ['ArrowDown', 'ArrowUp', 'Enter', ' ']) {
      const event = key(trigger(), name);
      expect(event.defaultPrevented, name).toBe(true);
      expect(menu(), name).not.toBeNull();
      click(trigger());
    }
  });

  it('leaves other keys to the page', () => {
    const event = key(trigger(), 'a');
    expect(event.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
  });

  it('renders every item as a menuitem outside the tab order', () => {
    click(trigger());
    expect(items().length).toBe(3);
    for (const item of items()) {
      expect(item.getAttribute('role')).toBe('menuitem');
      expect(item.getAttribute('tabindex')).toBe('-1');
    }
  });

  /** An item closes the menu a task behind its click, so the consumer's handler runs first. */
  const settle = async (): Promise<void> => {
    await new Promise<void>(resolve => setTimeout(resolve));
    fixture.detectChanges();
  };

  it('closes the menu when an item is clicked, once its handler has run', async () => {
    click(trigger());
    items()[0].focus();

    click(items()[0]);
    expect(fixture.componentInstance.picked).toEqual(['copy']);
    expect(menu()).not.toBeNull();

    await settle();
    expect(menu()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(document.activeElement).toBe(trigger());
  });

  it('closes the menu on Enter and on Space the same way', async () => {
    for (const name of ['Enter', ' ']) {
      click(trigger());
      items()[2].focus();

      const event = key(items()[2], name);
      expect(event.defaultPrevented).toBe(true);
      await settle();

      expect(menu()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    }
    expect(fixture.componentInstance.picked).toEqual(['rename', 'rename']);
  });

  it('leaves focus alone when it was not in the menu', async () => {
    const elsewhere = document.body.appendChild(document.createElement('input'));
    click(trigger());
    elsewhere.focus();

    click(items()[0]);
    await settle();

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(elsewhere);
    elsewhere.remove();
  });

  it('closes when the handler removed the row it was called on', async () => {
    fixture.destroy();
    const own = TestBed.createComponent(RowRemovingHost);
    own.detectChanges();
    (own.nativeElement as HTMLElement).querySelector('button')!.click();
    own.detectChanges();

    items()[0].click();
    expect(items()).toHaveLength(0);
    await new Promise<void>(resolve => setTimeout(resolve));
    own.detectChanges();

    expect(menu()).toBeNull();
    own.destroy();
  });

  it('stays open through a microtask checkpoint before the item handler, closed a task later', async () => {
    click(trigger());
    const item = items()[0];
    let openAtHandler: string | null = null;
    // A real click runs microtasks between listeners: stop after the pane's
    // capture listener, let them run, then read what the item's handler would see.
    item.closest('.wr-dropdown-overlay')!.addEventListener(
      'click',
      event => {
        event.stopPropagation();
        void Promise.resolve().then(() => {
          fixture.detectChanges();
          openAtHandler = trigger().getAttribute('aria-expanded');
        });
      },
      true
    );
    item.click();
    await Promise.resolve();
    await Promise.resolve();

    expect(openAtHandler).toBe('true');
    await settle();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('hands focus to the trigger when the handler removed the focused row', async () => {
    const own = TestBed.createComponent(RowRemovingHost);
    own.detectChanges();
    const button = (own.nativeElement as HTMLElement).querySelector('button')!;
    button.click();
    own.detectChanges();

    const row = items()[0];
    row.focus();
    row.click();
    expect(document.activeElement).toBe(document.body);
    await new Promise<void>(resolve => setTimeout(resolve));
    own.detectChanges();

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(button);
    own.destroy();
  });

  /** What a dialog does on close: hand focus to an element that has since gone. */
  const restoreToGone = (): void => wrRestoreFocus(document.createElement('button'));

  it('stands the trigger in for the gone item when an item closed the menu', async () => {
    const before = document.body.appendChild(document.createElement('button'));
    const elsewhere = document.body.appendChild(document.createElement('input'));
    wrNoteFocusReturn(before);
    click(trigger());
    elsewhere.focus();

    click(items()[0]);
    await settle();
    restoreToGone();

    expect(document.activeElement).toBe(trigger());
    before.remove();
    elsewhere.remove();
  });

  it('leaves a pending focus return alone on any other close', () => {
    const before = document.body.appendChild(document.createElement('button'));
    const elsewhere = document.body.appendChild(document.createElement('input'));
    wrNoteFocusReturn(before);

    click(trigger());
    elsewhere.focus();
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(menu()).toBeNull();

    click(trigger());
    elsewhere.focus();
    key(elsewhere, 'Escape');
    expect(menu()).toBeNull();

    restoreToGone();
    expect(document.activeElement).toBe(before);
    before.remove();
    elsewhere.remove();
  });

  it('stays open when a disabled item is clicked', async () => {
    click(trigger());
    // jsdom loads no stylesheet, so the click a browser stops with
    // `pointer-events: none` lands here: the item's own guard is what is held.
    click(items()[1]);
    await settle();

    expect(menu()).not.toBeNull();
  });

  it('takes a close() of the handler itself, and reports one close', async () => {
    fixture.destroy();
    const own = TestBed.createComponent(SelfClosingHost);
    own.detectChanges();
    (own.nativeElement as HTMLElement).querySelector('button')!.click();
    own.detectChanges();

    items()[0].click();
    await Promise.resolve();
    own.detectChanges();

    expect(menu()).toBeNull();
    expect(own.componentInstance.closes).toBe(1);
    own.destroy();
  });

  it('announces a disabled item and refuses to activate it by keyboard', () => {
    click(trigger());
    const disabled = items()[1];

    expect(disabled.getAttribute('aria-disabled')).toBe('true');
    expect(disabled.classList.contains('wr-dropdown-item--disabled')).toBe(true);

    key(disabled, 'Enter');
    key(disabled, ' ');
    expect(fixture.componentInstance.picked).toEqual([]);
  });

  it('leaves focus on the trigger when a click or a key opens the menu', async () => {
    trigger().focus();
    click(trigger());
    await fixture.whenStable();
    expect(menu()).not.toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    click(trigger());
    for (const name of ['Enter', ' ', 'ArrowDown', 'ArrowUp']) {
      key(trigger(), name);
      await fixture.whenStable();
      expect(menu(), `${name} did not open`).not.toBeNull();
      expect(document.activeElement, `${name} moved focus`).toBe(trigger());
      key(trigger(), 'Escape');
    }
  });

  it('walks in from the trigger: ArrowDown at the first item, ArrowUp at the last', async () => {
    trigger().focus();
    click(trigger());
    await fixture.whenStable();

    expect(key(trigger(), 'ArrowDown').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(items()[0]);

    key(items()[0], 'Escape');
    expect(document.activeElement).toBe(trigger());

    click(trigger());
    await fixture.whenStable();
    expect(key(trigger(), 'ArrowUp').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(items()[2]);
  });

  it('asks for a visible ring on the item an arrow moves to', async () => {
    trigger().focus();
    click(trigger());
    await fixture.whenStable();
    const focus = vi.spyOn(items()[0], 'focus');

    key(trigger(), 'ArrowDown');

    expect(focus).toHaveBeenCalledWith({ focusVisible: true });
    expect(document.activeElement).toBe(items()[0]);
  });

  it('jumps to an item by a letter typed on the trigger', async () => {
    trigger().focus();
    click(trigger());
    await fixture.whenStable();

    expect(key(trigger(), 'r').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(items()[2]);
  });

  it('closes on Escape and on Tab from the trigger and keeps focus there', async () => {
    trigger().focus();
    click(trigger());
    await fixture.whenStable();
    key(trigger(), 'Escape');
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());

    click(trigger());
    await fixture.whenStable();
    // No tab stop in a menu: Tab closes it and the browser moves on from the trigger.
    expect(key(trigger(), 'Tab').defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  it('moves focus onto the first item once the menu has rendered, under wrDropdownAutoFocus', async () => {
    fixture.destroy();
    fixture = TestBed.createComponent(AutoFocusHost) as unknown as typeof fixture;
    fixture.detectChanges();
    // The static, prefixed input leaves no native `autofocus` on the consumer's button.
    expect(trigger().hasAttribute('autofocus')).toBe(false);
    // The initial focus is queued in a microtask, so it lands after the synchronous
    // `detectChanges` an event triggers — worth pinning, because every arrow key
    // measures its next target from `document.activeElement`.
    click(trigger());
    expect(document.activeElement).not.toBe(items()[0]);

    await Promise.resolve();
    expect(document.activeElement).toBe(items()[0]);

    key(items()[0], 'Escape');
    key(trigger(), 'Enter');
    await Promise.resolve();
    expect(document.activeElement).toBe(items()[0]);
  });

  it('skips a disabled item when the arrows walk the menu', async () => {
    click(trigger());
    await Promise.resolve();
    key(trigger(), 'ArrowDown');

    // Focus is on the first item; ArrowDown must land on 'Rename', not 'Delete'.
    key(menu()!, 'ArrowDown');
    expect(document.activeElement).toBe(items()[2]);

    key(menu()!, 'End');
    expect(document.activeElement).toBe(items()[2]);
    key(menu()!, 'Home');
    expect(document.activeElement).toBe(items()[0]);
  });

  it('closes on Escape and hands focus back to the trigger', () => {
    click(trigger());
    key(menu()!, 'Escape');

    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
  });

  /**
   * Tab closes the menu and moves on FROM THE TRIGGER.
   *
   * The menu lives in the overlay container at the end of `<body>`, so the
   * browser's Tab, run from an item, went to the top of the page (Shift+Tab to
   * the footer), and the close found focus outside the pane with nothing to hand
   * back. The fix puts focus on the trigger at keydown time and leaves the event
   * alone, so the browser's own Tab carries on from there.
   *
   * jsdom performs no sequential navigation, so this can only see the first half:
   * the trigger focused synchronously, inside the keydown, with the default
   * action intact. The browser's move is stood in for by focusing a neighbour by
   * hand, which is enough to pin the other guard — the close that follows must
   * not pull focus back. Where focus actually lands is a real-browser question.
   */
  it('hands Tab to the trigger so the browser moves on from there', async () => {
    const next = document.createElement('button');
    document.body.appendChild(next);

    try {
      trigger().focus();
      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      await fixture.whenStable();
      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));
      expect(document.activeElement).toBe(items()[0]);

      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      items()[0].dispatchEvent(tab);
      expect(tab.defaultPrevented, 'Tab was prevented').toBe(false);
      expect(document.activeElement, 'focus was left inside the menu').toBe(trigger());

      next.focus();
      await fixture.whenStable();
      expect(menu()).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(document.activeElement, 'the close pulled focus back').toBe(next);
    } finally {
      next.remove();
    }
  });

  it('runs the whole menu-button round trip from the keyboard alone', async () => {
    // No synchronous `detectChanges` anywhere in this one: under zoneless CD a
    // keystroke schedules the render in a macrotask, and a `detectChanges` after
    // the event paints the DOM before any deferred work runs.
    const press = async (el: EventTarget, name: string): Promise<KeyboardEvent> => {
      const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
      el.dispatchEvent(event);
      await fixture.whenStable();
      return event;
    };
    const focused = (): string | undefined => document.activeElement?.textContent?.trim();

    trigger().focus();
    await press(trigger(), 'Enter');
    expect(menu()).not.toBeNull();
    expect(document.activeElement).toBe(trigger());
    await press(trigger(), 'ArrowDown');
    expect(focused()).toBe('Copy');

    // Both ends wrap, and the disabled row is never a stop.
    expect((await press(document.activeElement!, 'ArrowUp')).defaultPrevented).toBe(true);
    expect(focused()).toBe('Rename');
    await press(document.activeElement!, 'ArrowDown');
    expect(focused()).toBe('Copy');
    await press(document.activeElement!, 'End');
    expect(focused()).toBe('Rename');
    await press(document.activeElement!, 'Home');
    expect(focused()).toBe('Copy');

    await press(document.activeElement!, 'Escape');
    expect(menu()).toBeNull();
    expect(document.activeElement).toBe(trigger());
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
  });

  it('opens on hover when asked to', () => {
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();

    trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(menu()).not.toBeNull();

    // A click must not toggle it shut in hover mode.
    click(trigger());
    expect(menu()).not.toBeNull();
  });

  /**
   * Hover SHOWS a menu; it does not take the keyboard with it.
   *
   * The first-item focus was unconditional, so sweeping a cursor over a
   * `trigger="hover"` menu pulled the caret out of whatever the user was
   * typing — and moving the cursor away disposed the pane with focus still
   * inside it, dropping focus on `<body>` so the next Tab restarted from the
   * top of the document.
   */
  it('does not take the keyboard when the pointer opens it', async () => {
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();
    const elsewhere = document.createElement('input');
    document.body.appendChild(elsewhere);
    elsewhere.focus();

    try {
      trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();

      expect(menu()).not.toBeNull();
      expect(document.activeElement, 'the menu stole the caret').toBe(elsewhere);
    } finally {
      elsewhere.remove();
    }
  });

  it('gives focus back to the trigger when a hover menu closes under it', async () => {
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();

    trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    await Promise.resolve();
    fixture.detectChanges();

    // The user tabbed into the menu, then the pointer left.
    items()[0].focus();
    trigger().dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    fixture.detectChanges();

    expect(menu()).toBeNull();
    expect(document.activeElement, 'focus was stranded on <body>').toBe(trigger());
  });

  it('leaves focus alone when it had already moved out of the menu', async () => {
    // The other half of the close guard: `focusWasInside`. Without it the close
    // yanks the caret onto the trigger from wherever the user has since gone —
    // and an outside CLICK is itself one of the ways a menu closes, so the
    // field they clicked into would lose focus the moment they got there.
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();
    const elsewhere = document.createElement('input');
    document.body.appendChild(elsewhere);

    try {
      trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
      elsewhere.focus();

      trigger().dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
      fixture.detectChanges();

      expect(menu()).toBeNull();
      expect(document.activeElement, 'the close stole the caret').toBe(elsewhere);
    } finally {
      elsewhere.remove();
    }
  });

  /**
   * An open menu is fed every keydown on the page, not just its own.
   *
   * CDK's keyboard dispatcher routes document keydowns to the topmost overlay
   * regardless of focus, and a `trigger="hover"` menu is open with the caret
   * left in whatever the user was typing — so the menu handler swallowed
   * ArrowDown/ArrowUp/Home/End meant for that field and pulled focus into
   * itself, and Escape typed there dropped the caret on the nav trigger.
   */
  it('leaves keys typed outside it to the element they were typed in', async () => {
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();
    const elsewhere = document.createElement('input');
    document.body.appendChild(elsewhere);
    elsewhere.focus();

    try {
      trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      fixture.detectChanges();
      await Promise.resolve();
      fixture.detectChanges();
      expect(menu()).not.toBeNull();

      for (const name of ['ArrowDown', 'ArrowUp', 'Home', 'End']) {
        const event = key(elsewhere, name);
        expect(event.defaultPrevented, `${name} was swallowed`).toBe(false);
        expect(document.activeElement, `${name} stole the caret`).toBe(elsewhere);
      }

      // Escape still closes — that is the dispatcher's whole point — but from
      // out here it must not move focus.
      key(elsewhere, 'Escape');
      expect(menu()).toBeNull();
      expect(document.activeElement, 'Escape stole the caret').toBe(elsewhere);

      // Tab closes from out here too, and moves on from the field it was pressed
      // in rather than from the trigger.
      trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
      fixture.detectChanges();
      expect(menu()).not.toBeNull();
      expect(key(elsewhere, 'Tab').defaultPrevented).toBe(false);
      expect(menu()).toBeNull();
      expect(document.activeElement, 'Tab stole the caret').toBe(elsewhere);
    } finally {
      elsewhere.remove();
    }
  });

  it('focuses the first item when the KEYBOARD opens a hover menu under wrDropdownAutoFocus, never for the pointer', async () => {
    fixture.destroy();
    fixture = TestBed.createComponent(AutoFocusHost) as unknown as typeof fixture;
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();

    trigger().focus();
    trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    await Promise.resolve();
    expect(menu()).not.toBeNull();
    expect(document.activeElement).toBe(trigger());
    trigger().dispatchEvent(new MouseEvent('mouseleave', { bubbles: true }));
    fixture.detectChanges();
    expect(menu()).toBeNull();

    key(trigger(), 'ArrowDown');
    await Promise.resolve();
    fixture.detectChanges();

    expect(document.activeElement).toBe(items()[0]);
  });

  /**
   * `trigger="manual"` is for one menu shared by every row of a table: the row's
   * own click handler records the row, then calls `open()`. The host gets no
   * open listener, so a click or Enter on it does nothing; once open, the menu
   * closes the way the others do.
   */
  it('opens only through open() on a manual trigger, and still closes like the others', async () => {
    fixture.componentInstance.how.set('manual');
    fixture.detectChanges();

    click(trigger());
    expect(menu()).toBeNull();
    const enter = key(trigger(), 'Enter');
    expect(enter.defaultPrevented).toBe(false);
    expect(menu()).toBeNull();
    trigger().dispatchEvent(new MouseEvent('mouseenter', { bubbles: true }));
    fixture.detectChanges();
    expect(menu()).toBeNull();

    const directive = fixture.debugElement.query(By.directive(WrDropdown)).injector.get(WrDropdown);
    directive.open();
    fixture.detectChanges();
    expect(menu()).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');

    key(menu()!, 'Escape');
    expect(menu()).toBeNull();

    directive.toggle();
    fixture.detectChanges();
    expect(menu()).not.toBeNull();
    document.body.dispatchEvent(new MouseEvent('click', { bubbles: true }));
    fixture.detectChanges();
    expect(menu()).toBeNull();

    // An item closes the menu on every trigger.
    directive.open();
    fixture.detectChanges();
    click(items()[0]);
    expect(fixture.componentInstance.picked).toEqual(['copy']);
    await settle();
    expect(menu()).toBeNull();
  });

  it('takes the menu with it when the trigger is destroyed', () => {
    // The overlay lives in the CDK container, not in the destroyed view, so nothing
    // else would remove it.
    click(trigger());
    expect(menu()).not.toBeNull();

    fixture.destroy();
    expect(menu()).toBeNull();
  });
});

/**
 * The stylesheet against `WR_ANCHORED_POSITIONS`, not the painting.
 *
 * The arrow is a `::after` drawn by the shared `anchored-arrow` mixin, and jsdom
 * loads no stylesheet — so no spec here can see it, and one that asserted a
 * computed `content` would pass identically with the whole rule deleted. What a
 * unit test can hold is the drift the browser would only show on the one
 * placement nobody opened: a position added to `WrDropdownPosition` with no arrow
 * rule or no gap for it.
 *
 * The painting was measured in Chromium against the built showcase instead, for
 * the eight placements it had then, in both themes: `content: ""`, a 6px square
 * filled with the menu's own background and outlined on its two outward faces in the menu's
 * own border colour, 8px from trigger to menu, and `content: none` with a 4px gap
 * under `[arrow]="false"`.
 */
/** Controls in place of items, as in the column filter of a table. */
@Component({
  imports: [WrDropdown, WrDropdownMenu],
  template: `
    <button type="button" class="trigger" [wrDropdown]="menu">Filter</button>
    <wr-dropdown-menu #menu>
      <input class="search" type="search" aria-label="Search" />
      <button type="button" class="option">Admin</button>
      <button type="button" class="reset">Reset</button>
    </wr-dropdown-menu>
  `,
})
class PanelHost {}

describe('WrDropdown holding controls instead of items', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<PanelHost>>;

  const el = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
  const isOpen = (): boolean => document.querySelector('.wr-dropdown-menu') !== null;

  const key = (name: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true, ...init });
    document.activeElement!.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    // jsdom lays nothing out, and an element with no box is no focus stop.
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PanelHost);
    fixture.detectChanges();
    el('.trigger').focus();
    key('Enter');
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('opens with focus on the trigger, and Tab or an arrow walks in', () => {
    expect(isOpen()).toBe(true);
    expect(document.activeElement).toBe(el('.trigger'));

    expect(key('Tab').defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('.search'));

    el('.trigger').focus();
    key('ArrowDown');
    expect(document.activeElement).toBe(el('.search'));

    el('.trigger').focus();
    key('ArrowUp');
    expect(document.activeElement).toBe(el('.reset'));
    expect(isOpen()).toBe(true);
  });

  it('leaves Tab to the browser between the controls, in either direction', () => {
    for (const [from, shiftKey] of [
      ['.search', false],
      ['.option', false],
      ['.option', true],
      ['.reset', true],
    ] as const) {
      el(from).focus();
      expect(key('Tab', { shiftKey }).defaultPrevented, `${from}, shift ${shiftKey}`).toBe(false);
      expect(isOpen(), `${from}, shift ${shiftKey}`).toBe(true);
      expect(document.activeElement).toBe(el(from));
    }
  });

  it('closes past the last control, and the browser moves on from the trigger', () => {
    el('.reset').focus();
    expect(key('Tab').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(el('.trigger'));
    expect(isOpen()).toBe(false);
  });

  it('steps back onto the trigger before the first control', () => {
    el('.search').focus();
    expect(key('Tab', { shiftKey: true }).defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(el('.trigger'));
    expect(isOpen()).toBe(false);
  });

  it('leaves the arrows typed in a control to that control', () => {
    el('.search').focus();
    expect(key('ArrowDown').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(el('.search'));
  });
});

describe('the dropdown arrow stylesheet', () => {
  const code = readFileSync(join(process.cwd(), 'projects/lib/dropdown/styles/_index.scss'), 'utf8')
    .split('\n')
    .filter(line => !line.trim().startsWith('//'))
    .join('\n');
  const placements = Object.keys(WR_ANCHORED_POSITIONS) as WrDropdownPosition[];

  it('emits the arrow for every placement the directive can land on', () => {
    // The mixin draws all twelve unless a caller narrows it with
    // `$placements-used`, which is how the dropdown once lost `left-start`.
    expect(placements).toHaveLength(12);
    expect(code).toContain('arrow.anchored-arrow(');
    expect(code).not.toContain('$placements-used');
  });

  /** The selectors written inside `&--arrow { … }`, one per rule. */
  const arrowTier = (): string[] => {
    const block = /&--arrow\s*\{([\s\S]*?)\n {2}\}/.exec(code)?.[1] ?? '';
    return [...block.matchAll(/^\s*(&[^{]*)\{/gm)].map(match => match[1].trim());
  };

  it('opens a gap on every placement, and a wider one when the arrow is drawn', () => {
    const wider = arrowTier().join('\n');
    for (const name of placements) {
      expect(code, `no plain gap for ${name}`).toMatch(new RegExp(`&--${name}[,\\s{]`));
      expect(wider, `no arrow gap for ${name}`).toMatch(new RegExp(`\\.wr-dropdown-overlay--${name}[,)]`));
    }
  });
});

/**
 * Without `exportAs` a template cannot reach the trigger at all — `#d="wrDropdown"`
 * fails to compile rather than resolving to nothing — so mounting the host is half
 * the assertion, and the other half is that the reference is the directive and not
 * the button it sits on. The name is the trigger's; the PANEL keeps `wrDropdownMenu`.
 */
describe('WrDropdown template reference', () => {
  @Component({
    imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
    template: `
      <button type="button" [wrDropdown]="menu" #ref="wrDropdown">Actions</button>
      <wr-dropdown-menu #menu>
        <wr-dropdown-item>Copy</wr-dropdown-item>
      </wr-dropdown-menu>
    `,
  })
  class ExportHost {
    readonly dropdown = viewChild.required<WrDropdown>('ref');
  }

  it('publishes the instance as `wrDropdown`', () => {
    TestBed.resetTestingModule();

    const fixture = TestBed.createComponent(ExportHost);
    fixture.detectChanges();

    const dropdown = fixture.componentInstance.dropdown();
    expect(dropdown).toBeInstanceOf(WrDropdown);
    expect(dropdown.isOpen()).toBe(false);

    fixture.destroy();
  });
});

/**
 * Every documented `[position]`, driven once each.
 *
 * The position lands as a class on the CDK overlay PANE — `wr-dropdown-overlay--<pos>`
 * — which is what a consumer styles against and what the stylesheet keys its
 * arrow and offsets on. jsdom has no layout, so every box is 0×0, the first
 * candidate always "fits", and the class is the requested placement; the class
 * is the contract that survives, and it is the one a typo in the position map
 * would break. The flip itself is driven below with stubbed rects.
 */
describe('WrDropdown pane position', () => {
  @Component({
    imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
    template: `
      <button type="button" [wrDropdown]="menu" [position]="pos()" [arrow]="arrow()">Open</button>
      <wr-dropdown-menu #menu><wr-dropdown-item>Copy</wr-dropdown-item></wr-dropdown-menu>
    `,
  })
  class PositionHost {
    readonly pos = signal<WrDropdownPosition>('bottom-start');
    readonly arrow = signal(true);
  }

  const POSITIONS: readonly WrDropdownPosition[] = [
    'top',
    'top-start',
    'top-end',
    'bottom',
    'bottom-start',
    'bottom-end',
    'left',
    'left-start',
    'left-end',
    'right',
    'right-start',
    'right-end',
  ];

  let fixture: ReturnType<typeof TestBed.createComponent<PositionHost>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PositionHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it.each(POSITIONS)('%s reaches the pane as a class', position => {
    fixture.componentInstance.pos.set(position);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();

    const pane = document.querySelector('.wr-dropdown-overlay');
    expect(pane).not.toBeNull();
    expect(pane!.classList).toContain(`wr-dropdown-overlay--${position}`);
  });

  const open = (): HTMLElement => {
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
    return document.querySelector<HTMLElement>('.wr-dropdown-overlay')!;
  };

  it('marks the pane for an arrow unless asked not to', () => {
    expect(open().classList).toContain('wr-dropdown-overlay--arrow');
  });

  it('leaves the arrow off when `arrow` is false, and keeps the placement', () => {
    fixture.componentInstance.arrow.set(false);
    fixture.detectChanges();
    const pane = open();

    expect(pane.classList).not.toContain('wr-dropdown-overlay--arrow');
    // The gap still needs to know which edge faces the trigger.
    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-start');
  });

  it('reads a static `arrow="false"` as false, the way every boolean attribute here does', () => {
    @Component({
      imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
      template: `
        <button type="button" [wrDropdown]="menu" arrow="false">Open</button>
        <wr-dropdown-menu #menu><wr-dropdown-item>Copy</wr-dropdown-item></wr-dropdown-menu>
      `,
    })
    class StaticHost {}

    fixture.destroy();
    const host = TestBed.createComponent(StaticHost);
    host.detectChanges();
    (host.nativeElement as HTMLElement).querySelector('button')!.click();
    host.detectChanges();

    expect(document.querySelector('.wr-dropdown-overlay')!.classList).not.toContain('wr-dropdown-overlay--arrow');
    host.destroy();
  });
});

/**
 * The flip, through the real `FlexibleConnectedPositionStrategy`.
 *
 * jsdom lays nothing out, so on its own every rect is 0×0 and the requested
 * placement always fits. The layout is stubbed to make one not fit — a 1024×768
 * viewport (the CDK measures it as `documentElement.clientWidth` / `clientHeight`,
 * which jsdom reports as 0), the trigger pinned near one of its edges, and the pane
 * as a 160×120 menu — and everything else stays the CDK's own arithmetic. What is asserted is
 * the class the gap and the arrow key off: the placement the menu LANDED on.
 * Where the arrow then draws is CSS, and was checked in Chromium (see the
 * stylesheet guards above).
 *
 * Before the fallback chains every list held one position, so the CDK had nothing
 * to flip to and pushed the menu back over its own trigger instead — measured in
 * Chromium at 1280×700 with a `bottom-start` trigger 40px above the fold, the menu
 * started at y=626, inside the trigger's 630–660.
 */
describe('WrDropdown when the requested placement does not fit', () => {
  @Component({
    imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
    template: `
      <button type="button" [wrDropdown]="menu" [position]="pos()" [arrow]="arrow()">Open</button>
      <wr-dropdown-menu #menu><wr-dropdown-item>Copy</wr-dropdown-item></wr-dropdown-menu>
    `,
  })
  class FlipHost {
    readonly pos = signal<WrDropdownPosition>('bottom-start');
    readonly arrow = signal(true);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FlipHost>>;
  let triggerRect = { x: 0, y: 0, width: 0, height: 0 };
  /** The pane's classes each time the CDK measured it. */
  let measuredWith: string[] = [];
  /** The pane's box as the CDK measures it — a fixed menu unless a test says otherwise. */
  let paneSize: (pane: Element) => { width: number; height: number };

  const rect = ({ x, y, width, height }: typeof triggerRect): DOMRect => ({
    x,
    y,
    width,
    height,
    top: y,
    left: x,
    right: x + width,
    bottom: y + height,
    toJSON: () => ({}),
  });

  const root = document.documentElement;

  beforeEach(() => {
    measuredWith = [];
    paneSize = () => ({ width: 160, height: 120 });
    Object.defineProperty(root, 'clientWidth', { configurable: true, get: () => 1024 });
    Object.defineProperty(root, 'clientHeight', { configurable: true, get: () => 768 });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.classList.contains('wr-dropdown-trigger')) return rect(triggerRect);
      if (this.classList.contains('cdk-overlay-pane')) {
        measuredWith.push(this.className);
        return rect({ x: 0, y: 0, ...paneSize(this) });
      }
      return rect({ x: 0, y: 0, width: 0, height: 0 });
    });
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FlipHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    // Own properties shadowing the prototype getters; deleting them restores jsdom's.
    delete (root as { clientWidth?: number }).clientWidth;
    delete (root as { clientHeight?: number }).clientHeight;
  });

  const openAt = (position: WrDropdownPosition, at: typeof triggerRect): HTMLElement => {
    triggerRect = at;
    fixture.componentInstance.pos.set(position);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
    return document.querySelector<HTMLElement>('.wr-dropdown-overlay')!;
  };

  it('opens above a trigger with no room below, and the pane says so', () => {
    const pane = openAt('bottom-start', { x: 16, y: 730, width: 100, height: 30 });

    expect(pane.classList).toContain('wr-dropdown-overlay--top-start');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--bottom-start');
    expect(pane.classList).toContain('wr-dropdown-overlay--arrow');
  });

  it('comes back to the requested side once there is room for it again', async () => {
    const pane = openAt('bottom-start', { x: 16, y: 730, width: 100, height: 30 });
    expect(pane.classList).toContain('wr-dropdown-overlay--top-start');

    // The page scrolled the trigger up; the CDK re-applies on the viewport's
    // own change stream, which is throttled, hence the wait.
    triggerRect = { x: 16, y: 100, width: 100, height: 30 };
    window.dispatchEvent(new Event('resize'));
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-start');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--top-start');
  });

  it('opens below a trigger with no room above', () => {
    const pane = openAt('top-end', { x: 400, y: 10, width: 100, height: 30 });

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-end');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--top-end');
  });

  it('crosses to the other side of a trigger at the inline edge', () => {
    const pane = openAt('right', { x: 950, y: 300, width: 60, height: 30 });

    expect(pane.classList).toContain('wr-dropdown-overlay--left');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--right');
  });

  it('is measured WITH the gap it will render with', () => {
    // The gap is padding keyed by the placement class, and the CDK measures the
    // pane inside its own `apply()`. A class carried by the position's
    // `panelClass` — the way `wr-popover` tags its links — is taken off the pane
    // before that measurement, so the size tested for fit had no gap in it, and a
    // menu with less room than the gap was squeezed instead of flipped (see
    // `wrDropdownPositions`). jsdom paints no padding, so what is pinned is the
    // precondition: the class is on the pane at the moment it is measured.
    openAt('bottom-start', { x: 16, y: 100, width: 100, height: 30 });

    expect(measuredWith.length).toBeGreaterThan(0);
    for (const classes of measuredWith) {
      expect(classes).toContain('wr-dropdown-overlay--bottom-start');
      expect(classes).toContain('wr-dropdown-overlay--arrow');
    }
  });

  /**
   * The gap is PADDING on the edge that faces the trigger, so the pane's box
   * depends on the class it carries: a 160×66 menu measures 168 wide beside its
   * trigger and 74 tall below or above it. That is the stub the fixed 160×120
   * pane above cannot stand in for — every link measures the same there, so a
   * link tested with the wrong gap passes as though it were the right one.
   */
  const withGap = (pane: Element): { width: number; height: number } => {
    const on = (...names: string[]): boolean =>
      names.some(name => pane.classList.contains(`wr-dropdown-overlay--${name}`));
    return {
      width: 160 + (on('left', 'left-start', 'left-end', 'right', 'right-start', 'right-end') ? 8 : 0),
      height: 66 + (on('top', 'top-start', 'top-end', 'bottom', 'bottom-start', 'bottom-end') ? 8 : 0),
    };
  };

  /** The height the CDK gave the box the pane is laid out in. */
  const boxHeight = (pane: HTMLElement): number => parseFloat(pane.parentElement!.style.height);

  it('drops a side menu below or above by the box it renders with, not the one it was measured with', async () => {
    paneSize = withGap;
    // Neither side has 168px; 70px below the trigger holds the 66px menu but not
    // the 74px pane it becomes once the gap moves to its top edge. Measured in
    // Chromium before the fix: `--bottom`, and the menu squeezed from 74px to 68px.
    const pane = openAt('right', { x: 100, y: 668, width: 824, height: 30 });
    await fixture.whenStable();

    expect(pane.classList).toContain('wr-dropdown-overlay--top');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--bottom');
    // Measured a second time, carrying the block gap it fell into — and given the
    // room above to lay out in, rather than the 70px box the first pass handed it.
    expect(measuredWith.at(0)).toContain('wr-dropdown-overlay--right');
    expect(measuredWith.at(-1)).toContain('wr-dropdown-overlay--bottom');
    expect(boxHeight(pane)).toBeGreaterThanOrEqual(74);
  });

  it('keeps a side menu below its trigger when the whole pane fits there', async () => {
    paneSize = withGap;
    const pane = openAt('left', { x: 100, y: 658, width: 824, height: 30 });
    await fixture.whenStable();

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom');
    expect(boxHeight(pane)).toBeGreaterThanOrEqual(74);
  });

  it('does not flap back beside the trigger while it stays open', async () => {
    paneSize = withGap;
    const pane = openAt('right', { x: 100, y: 658, width: 824, height: 30 });
    await fixture.whenStable();
    expect(pane.classList).toContain('wr-dropdown-overlay--bottom');

    // Room on the right again. Measured with the block gap, the side link would
    // look 8px narrower than it renders — so the sides stay out until it closes.
    triggerRect = { x: 100, y: 300, width: 100, height: 30 };
    window.dispatchEvent(new Event('resize'));
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--right');
  });

  it('crosses an aligned side menu to the other side, keeping its alignment', () => {
    const pane = openAt('right-start', { x: 950, y: 300, width: 60, height: 30 });

    expect(pane.classList).toContain('wr-dropdown-overlay--left-start');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--right-start');

    fixture.destroy();
    fixture = TestBed.createComponent(FlipHost);
    fixture.detectChanges();
    const other = openAt('left-end', { x: 10, y: 300, width: 60, height: 30 });

    expect(other.classList).toContain('wr-dropdown-overlay--right-end');
    expect(other.classList).not.toContain('wr-dropdown-overlay--left-end');
  });

  it('anchors an aligned side menu to the edge of the trigger it names', () => {
    // `right-start` starts at the trigger's inline end and shares its top edge;
    // `right-end` shares its bottom edge, so the 120px pane ends at 330.
    const start = openAt('right-start', { x: 100, y: 300, width: 60, height: 30 });
    expect([start.parentElement!.style.left, start.parentElement!.style.top]).toEqual(['160px', '300px']);

    fixture.destroy();
    fixture = TestBed.createComponent(FlipHost);
    fixture.detectChanges();
    const end = openAt('right-end', { x: 100, y: 300, width: 60, height: 30 });
    expect([end.parentElement!.style.left, end.parentElement!.style.bottom]).toEqual(['160px', '438px']);
  });

  it('drops an aligned side menu below with the block gap, and keeps it there', async () => {
    paneSize = withGap;
    // Neither side has 168px, and below holds the 74px pane.
    const pane = openAt('left-start', { x: 100, y: 300, width: 824, height: 30 });
    await fixture.whenStable();

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-start');
    expect(measuredWith.at(0)).toContain('wr-dropdown-overlay--left-start');
    expect(measuredWith.at(-1)).toContain('wr-dropdown-overlay--bottom-start');

    // Room beside the trigger again: the side links stay out until it closes.
    triggerRect = { x: 400, y: 300, width: 100, height: 30 };
    window.dispatchEvent(new Event('resize'));
    await new Promise(resolve => setTimeout(resolve, 50));

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-start');
    expect(pane.classList).not.toContain('wr-dropdown-overlay--left-start');
  });

  it('stays where it was asked to open when that fits', () => {
    const pane = openAt('bottom-start', { x: 16, y: 100, width: 100, height: 30 });

    expect(pane.classList).toContain('wr-dropdown-overlay--bottom-start');
    expect(pane.className.match(/wr-dropdown-overlay--(?!arrow)[a-z-]+/g)).toEqual([
      'wr-dropdown-overlay--bottom-start',
    ]);
  });
});

/**
 * A second `[wrDropdown]` whose trigger lives inside the first menu, which is
 * not `[wrDropdownSubmenu]` (see dropdown-submenu.spec.ts). It is an anchored
 * menu like any other, so it gets the same arrow and the same placement
 * bookkeeping: pointing at the row that opened it, from the side it opened on.
 */
describe('WrDropdown nested inside another menu', () => {
  @Component({
    imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
    template: `
      <button type="button" [wrDropdown]="file">File</button>
      <wr-dropdown-menu #file>
        <wr-dropdown-item>New</wr-dropdown-item>
        <button type="button" class="share" [wrDropdown]="share" position="right">Share</button>
      </wr-dropdown-menu>
      <wr-dropdown-menu #share>
        <wr-dropdown-item>Copy link</wr-dropdown-item>
      </wr-dropdown-menu>
    `,
  })
  class NestedHost {}

  afterEach(() => {
    vi.restoreAllMocks();
    delete (document.documentElement as { clientWidth?: number }).clientWidth;
    delete (document.documentElement as { clientHeight?: number }).clientHeight;
  });

  it('anchors the submenu to its own row, and marks that pane with its own placement and the arrow', () => {
    // Anchored to WHICH element is geometry, so the layout is stubbed the way the
    // flip specs above stub it: the outer trigger in the top corner, the Share row
    // lower down with its inline end at x=200, and every pane a 160x66 menu.
    const root = document.documentElement;
    Object.defineProperty(root, 'clientWidth', { configurable: true, get: () => 1024 });
    Object.defineProperty(root, 'clientHeight', { configurable: true, get: () => 768 });
    const box = (x: number, y: number, width: number, height: number): DOMRect => ({
      x,
      y,
      width,
      height,
      top: y,
      left: x,
      right: x + width,
      bottom: y + height,
      toJSON: () => ({}),
    });
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
      if (this.classList.contains('share')) return box(40, 200, 160, 32);
      if (this.classList.contains('wr-dropdown-trigger')) return box(16, 16, 80, 30);
      if (this.classList.contains('cdk-overlay-pane')) return box(0, 0, 160, 66);
      return box(0, 0, 0, 0);
    });

    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(NestedHost);
    fixture.detectChanges();

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
    const share = document.querySelector<HTMLElement>('.share')!;
    share.click();
    fixture.detectChanges();

    const panes = [...document.querySelectorAll<HTMLElement>('.wr-dropdown-overlay')];
    expect(panes).toHaveLength(2);
    expect(panes[0].classList).toContain('wr-dropdown-overlay--bottom-start');
    expect(panes[1].classList).toContain('wr-dropdown-overlay--right');
    for (const pane of panes) expect(pane.classList).toContain('wr-dropdown-overlay--arrow');

    // The submenu names the row that opened it, and starts at that row's inline
    // end — 200, where anchoring to the outer trigger would have put it at 96.
    expect(panes[1].querySelector('[role="menu"]')!.getAttribute('aria-labelledby')).toBe(share.id);
    expect(panes[1].parentElement!.style.left).toBe('200px');

    fixture.destroy();
  });
});

/**
 * The flip chains, asserted as a TABLE — the same properties `wr-popover`'s
 * chains are held to, since these are those chains.
 */
describe('WrDropdown placement fallbacks', () => {
  const names = Object.keys(WR_ANCHORED_POSITIONS) as WrDropdownPosition[];

  it('gives every placement somewhere to flip to, leading with itself', () => {
    for (const name of names) {
      const chain = WR_ANCHORED_FALLBACKS[name];
      expect(chain.length, `${name} has no fallback`).toBeGreaterThan(1);
      expect(chain[0], `${name} does not lead with itself`).toBe(name);
      expect(new Set(chain).size, `${name} repeats a placement`).toBe(chain.length);
      for (const link of chain) expect(names, `${name} names a placement that does not exist`).toContain(link);
    }
  });

  it('keeps the requested alignment down a block-axis chain, and never sends it sideways', () => {
    const alignment = (name: WrDropdownPosition): string => name.split('-')[1] ?? '';
    for (const name of ['top', 'top-start', 'top-end', 'bottom', 'bottom-start', 'bottom-end'] as const) {
      for (const link of WR_ANCHORED_FALLBACKS[name]) {
        expect(link).toMatch(/^(top|bottom)/);
        expect(alignment(link)).toBe(alignment(name));
      }
    }
  });

  it('lets a side placement reach the block axis, where a phone has the room', () => {
    for (const name of ['left', 'left-start', 'left-end', 'right', 'right-start', 'right-end'] as const) {
      const chain = WR_ANCHORED_FALLBACKS[name];
      expect(
        chain.some(link => link.startsWith('bottom')),
        `${name} cannot fall below`
      ).toBe(true);
      expect(
        chain.some(link => link.startsWith('top')),
        `${name} cannot fall above`
      ).toBe(true);
    }
  });

  it('hands the CDK the chain in order, as untagged copies it can report back by identity', () => {
    for (const name of names) {
      const list = wrDropdownPositions(name);
      expect(list).toEqual(WR_ANCHORED_FALLBACKS[name].map(link => WR_ANCHORED_POSITIONS[link]));
      // A `panelClass` here would be stripped by the CDK before it measures the pane.
      expect(list.every(position => position.panelClass === undefined)).toBe(true);
      // Fresh objects each call: the directive matches the reported link by identity.
      expect(list[0]).not.toBe(WR_ANCHORED_POSITIONS[name]);
    }
  });

  it('offers the twelve placements `wr-popover` does', () => {
    expect([...names].sort()).toEqual(
      [
        'top',
        'top-start',
        'top-end',
        'bottom',
        'bottom-start',
        'bottom-end',
        'left',
        'left-start',
        'left-end',
        'right',
        'right-start',
        'right-end',
      ].sort()
    );
  });

  it('keeps the gap out of the CDK offsets, where a hover menu would lose the pointer crossing it', () => {
    // The gap is pane PADDING so the pointer is still over the overlay on its way
    // from the trigger to the menu. An offset would leave a strip of page between
    // them, and a `trigger="hover"` menu closes the moment the pointer is on it.
    for (const name of names) {
      for (const link of wrDropdownPositions(name)) {
        expect(link.offsetX, name).toBeUndefined();
        expect(link.offsetY, name).toBeUndefined();
      }
    }
  });
});

/**
 * The CDK reads the reading direction ONCE, as a string, when an overlay is
 * created, writes it as the host's `dir` on attach and never looks at it again —
 * so an application that flips while a panel is open mirrors the page around a
 * panel that stays behind, still resolving `start` to the side it has left.
 *
 * This menu is where that shows first, and the reason is circular: the docs
 * site's own LTR/RTL switch lives INSIDE a dropdown, and the `wr-segmented` it
 * is built from reads `Directionality` live — so the thumb slid to the other
 * slot while the pane around it still laid out `ltr`, and parked under the
 * opposite label.
 *
 * Read off the rendered overlay. `dir` goes on the HOST wrapper, not on the
 * pane, which is where `panelClass` lands; and the CDK pins the bounding box to
 * one physical edge, which is the placement half nothing rewrites unless the
 * strategy is applied again.
 */
describe('WrDropdown across a direction flip', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let ambient: Directionality;

  const trigger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dropdown-overlay');
  const overlayHost = (): HTMLElement => pane()!.parentElement!;

  /**
   * Where the CDK pinned the `bottom-start` menu, as an edge pair. A `start`
   * anchor is `left` in LTR and `right` in RTL, and re-resolving it is the whole
   * of what `updatePosition()` is there for — `setDirection()` writes the
   * attribute and stops.
   */
  const anchoredTo = (): [string, string] => [overlayHost().style.left, overlayHost().style.right];

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  /** A signal write is state, not an event: it lands on the next pass. */
  const flipTo = (direction: 'ltr' | 'rtl'): void => {
    ambient.valueSignal.set(direction);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    ambient = TestBed.inject(Directionality);
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('mirrors a menu that is already open', () => {
    open();
    expect([overlayHost().getAttribute('dir'), anchoredTo()]).toEqual(['ltr', ['0px', 'auto']]);

    flipTo('rtl');

    expect([overlayHost().getAttribute('dir'), anchoredTo()]).toEqual(['rtl', ['auto', '0px']]);
  });

  it('mirrors an aligned side menu with nothing but the direction', () => {
    @Component({
      imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
      template: `
        <button type="button" [wrDropdown]="menu" position="left-start">Open</button>
        <wr-dropdown-menu #menu><wr-dropdown-item>Copy</wr-dropdown-item></wr-dropdown-menu>
      `,
    })
    class SideHost {}

    const side = TestBed.createComponent(SideHost);
    side.detectChanges();
    (side.nativeElement as HTMLElement).querySelector('button')!.click();
    side.detectChanges();
    const sideHost = (): HTMLElement =>
      document.querySelector<HTMLElement>('.wr-dropdown-overlay--left-start')!.parentElement!;

    // `left-start` puts the menu's END edge on the trigger's START edge: pinned
    // by its right edge in LTR, by its left edge once mirrored. No offset to turn
    // around, the gap being padding, so the pane keeps its name and no transform.
    expect([sideHost().getAttribute('dir'), sideHost().style.left, sideHost().style.right]).toEqual([
      'ltr',
      'auto',
      '0px',
    ]);

    ambient.valueSignal.set('rtl');
    side.detectChanges();

    expect([sideHost().getAttribute('dir'), sideHost().style.left, sideHost().style.right]).toEqual([
      'rtl',
      '0px',
      'auto',
    ]);
    expect(sideHost().querySelector<HTMLElement>('.wr-dropdown-overlay')!.style.transform).toBe('');

    side.destroy();
  });

  it('leaves the menu alone when the write lands on the direction it already has', () => {
    open();
    flipTo('ltr');

    // A no-op write must not yank a panel the user is reading — and the watch's
    // own mandatory first run is the same write, on every menu in the app.
    expect([overlayHost().getAttribute('dir'), anchoredTo()]).toEqual(['ltr', ['0px', 'auto']]);
  });

  it('gives a reopened menu a follower of its own', () => {
    open();
    trigger().click();
    fixture.detectChanges();
    expect(pane()).toBeNull();

    // Nothing may still be writing through the ref that closed: `dispose()`
    // nulls the host element `setDirection()` writes to, so a follower that
    // outlived its overlay throws here rather than anywhere near a dropdown.
    flipTo('rtl');
    open();
    flipTo('ltr');

    expect([overlayHost().getAttribute('dir'), anchoredTo()]).toEqual(['ltr', ['0px', 'auto']]);
  });
});

/**
 * An `output()` belongs to the view that declares it, so a `closeOverlay()` on
 * the destroy path tried to emit into a dead `OutputRef`: Angular refused it
 * with `NG0953`, the consumer's `(closed)` never ran, and a console error was
 * left behind on every teardown of an open menu.
 *
 * There is nobody to notify at that point — the consumer's own view is going
 * away in the same pass — so the teardown is split from the notification.
 * `wr-popconfirm` already disposed without emitting; this brought the other two
 * into line.
 */
describe('WrDropdown destroyed while open', () => {
  @Component({
    imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
    template: `
      @if (alive()) {
        <button type="button" [wrDropdown]="menu">Actions</button>
        <wr-dropdown-menu #menu><wr-dropdown-item>Copy</wr-dropdown-item></wr-dropdown-menu>
      }
    `,
  })
  class TeardownHost {
    readonly alive = signal(true);
  }

  afterEach(() => TestBed.resetTestingModule());

  it('tears the overlay down without emitting into a destroyed output', async () => {
    // `console.warn`, not `console.error` — Angular reports NG0953 as a warning,
    // and a first version of this spec watched the wrong channel and therefore
    // passed with the fix reverted. It was caught by running it against the
    // reverted fix, which is the only thing that tells a real spec from a
    // vacuous one.
    const warnings: string[] = [];
    const warn = vi.spyOn(console, 'warn').mockImplementation((...args: unknown[]) => {
      warnings.push(args.map(String).join(' '));
    });

    const fixture = TestBed.createComponent(TeardownHost);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.alive.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    warn.mockRestore();

    expect(warnings.filter(message => message.includes('NG0953'))).toEqual([]);
  });
});

@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" [wrDropdown]="menu" [trigger]="how()" [wrDropdownDisabled]="off()">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Copy</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class DisabledHost {
  readonly how = signal<WrDropdownTrigger>('click');
  readonly off = signal(true);
  readonly dropdown = viewChild.required(WrDropdown);
}

describe('WrDropdown while disabled', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<DisabledHost>>;

  const trigger = (): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('button')!;
  const menu = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dropdown-menu');

  const setOff = (off: boolean): void => {
    fixture.componentInstance.off.set(off);
    fixture.detectChanges();
  };

  const click = (): void => {
    trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DisabledHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('opens nothing on a click, and lets the click through', () => {
    const seen: Event[] = [];
    const listen = (event: Event): number => seen.push(event);
    document.addEventListener('click', listen);

    click();
    document.removeEventListener('click', listen);

    expect(menu()).toBeNull();
    expect(seen).toHaveLength(1);
  });

  it('opens nothing on hover', () => {
    fixture.componentInstance.how.set('hover');
    fixture.detectChanges();

    trigger().dispatchEvent(new MouseEvent('mouseenter'));
    fixture.detectChanges();

    expect(menu()).toBeNull();
  });

  it.each(['ArrowDown', 'ArrowUp', 'Enter', ' '])('opens nothing on %j, and leaves the key to the host', name => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    trigger().dispatchEvent(event);
    fixture.detectChanges();

    expect(menu()).toBeNull();
    expect(event.defaultPrevented).toBe(false);
  });

  it('ignores open() and toggle() called from code, on a manual trigger too', () => {
    fixture.componentInstance.how.set('manual');
    fixture.detectChanges();
    const dropdown = fixture.componentInstance.dropdown();

    dropdown.open();
    fixture.detectChanges();
    dropdown.toggle();
    fixture.detectChanges();

    expect([dropdown.isOpen(), menu()]).toEqual([false, null]);
  });

  it('withdraws the popup ARIA and marks the host, leaving its own disabled state alone', () => {
    expect(trigger().hasAttribute('aria-haspopup')).toBe(false);
    expect(trigger().hasAttribute('aria-expanded')).toBe(false);
    expect(trigger().classList.contains('wr-dropdown-trigger--disabled')).toBe(true);
    expect(trigger().disabled).toBe(false);

    setOff(false);

    expect(trigger().getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(trigger().classList.contains('wr-dropdown-trigger--disabled')).toBe(false);
  });

  it('closes an open menu when it becomes disabled, and opens again once re-enabled', () => {
    setOff(false);
    click();
    expect(menu()).not.toBeNull();

    setOff(true);

    expect(menu()).toBeNull();
    expect(trigger().hasAttribute('aria-controls')).toBe(false);

    setOff(false);
    click();

    expect(menu()).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
  });
});

@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem],
  template: `
    <button type="button" [wrDropdown]="menu">View</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Plain</wr-dropdown-item>
      <wr-dropdown-item [checked]="grid()" (click)="grid.set(!grid())">Show grid</wr-dropdown-item>
      <wr-dropdown-item radio [checked]="view() === 'list'" (click)="view.set('list')">List</wr-dropdown-item>
      <wr-dropdown-item radio [checked]="view() === 'cards'" (click)="view.set('cards')">Cards</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class CheckedHost {
  readonly grid = signal(false);
  readonly view = signal<'list' | 'cards'>('list');
}

@Component({
  imports: [WrDropdown, WrDropdownMenu, WrDropdownItem, WrDropdownDivider],
  template: `
    <button type="button" [wrDropdown]="menu">Actions</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Copy</wr-dropdown-item>
      <wr-dropdown-divider />
      <wr-dropdown-item>Delete</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class DividerHost {}

describe('WrDropdownDivider', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<DividerHost>>;

  const trigger = (): HTMLButtonElement => (fixture.nativeElement as HTMLElement).querySelector('button')!;
  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-dropdown-item')];
  const divider = (): HTMLElement => document.querySelector<HTMLElement>('wr-dropdown-divider')!;
  const key = (el: EventTarget, name: string): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DividerHost);
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders a horizontal separator between the items, in the menu', () => {
    expect(divider().parentElement!.classList).toContain('wr-dropdown-menu');
    expect(divider().classList).toContain('wr-dropdown-divider');
    expect(divider().getAttribute('role')).toBe('separator');
    expect(divider().getAttribute('aria-orientation')).toBe('horizontal');
    expect(divider().hasAttribute('tabindex')).toBe(false);
    expect(divider().previousElementSibling).toBe(items()[0]);
  });

  it('is skipped by the arrows, which wrap over the items only', () => {
    key(trigger(), 'ArrowDown');
    expect(document.activeElement).toBe(items()[0]);

    key(items()[0], 'ArrowDown');
    expect(document.activeElement).toBe(items()[1]);

    key(items()[1], 'ArrowDown');
    expect(document.activeElement).toBe(items()[0]);

    key(items()[0], 'End');
    expect(document.activeElement).toBe(items()[1]);
  });

  it('is skipped by the type-ahead', () => {
    key(trigger(), 'ArrowDown');
    key(items()[0], 'd');
    expect(document.activeElement).toBe(items()[1]);
  });

  it('closes nothing when clicked', async () => {
    divider().click();
    await new Promise(resolve => setTimeout(resolve));
    fixture.detectChanges();

    expect(document.querySelector('.wr-dropdown-menu')).not.toBeNull();
  });
});

describe('WrDropdownItem checked state', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<CheckedHost>>;

  const items = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-dropdown-item')];
  const mark = (el: HTMLElement): SVGElement | null => el.querySelector('.wr-dropdown-item__check svg');

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(CheckedHost);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('stays a plain menuitem with no check column while checked is unset', () => {
    const [plain] = items();
    expect(plain.getAttribute('role')).toBe('menuitem');
    expect(plain.hasAttribute('aria-checked')).toBe(false);
    expect(plain.querySelector('.wr-dropdown-item__check')).toBeNull();
  });

  it('announces a checkbox and a radio with aria-checked', () => {
    const [, grid, list, cards] = items();
    expect(grid.getAttribute('role')).toBe('menuitemcheckbox');
    expect(grid.getAttribute('aria-checked')).toBe('false');
    expect(list.getAttribute('role')).toBe('menuitemradio');
    expect(list.getAttribute('aria-checked')).toBe('true');
    expect(cards.getAttribute('aria-checked')).toBe('false');
  });

  it('draws the mark only while checked and keeps the column either way', () => {
    const [, grid, list, cards] = items();
    expect(grid.querySelector('.wr-dropdown-item__check')).not.toBeNull();
    expect(mark(grid)).toBeNull();
    expect(mark(list)).not.toBeNull();
    expect(mark(cards)).toBeNull();
    expect(list.classList.contains('wr-dropdown-item--checked')).toBe(true);
  });

  it('follows the bound state', () => {
    const [, grid, , cards] = items();
    grid.click();
    cards.click();
    fixture.detectChanges();

    expect(grid.getAttribute('aria-checked')).toBe('true');
    expect(mark(grid)).not.toBeNull();
    expect(items()[2].getAttribute('aria-checked')).toBe('false');
    expect(cards.getAttribute('aria-checked')).toBe('true');
  });

  it('closes the menu like any item, and shows the new state when it reopens', async () => {
    items()[1].click();
    await new Promise<void>(resolve => setTimeout(resolve));
    fixture.detectChanges();
    expect(document.querySelector('.wr-dropdown-menu')).toBeNull();
    expect(fixture.componentInstance.grid()).toBe(true);

    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();
    expect(items()[1].getAttribute('aria-checked')).toBe('true');
  });

  it('activates from the keyboard like any item', () => {
    const [, grid] = items();
    grid.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    expect(fixture.componentInstance.grid()).toBe(true);
  });
});
