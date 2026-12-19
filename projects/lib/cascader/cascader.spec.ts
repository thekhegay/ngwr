import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';

import { WrFormField } from 'ngwr/form';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrCascader } from './cascader';
import type { WrCascaderOption } from './types';

const OPTIONS: readonly WrCascaderOption[] = [
  {
    value: 'eu',
    label: 'Europe',
    children: [
      { value: 'de', label: 'Germany', children: [{ value: 'ber', label: 'Berlin' }] },
      { value: 'fr', label: 'France', children: [{ value: 'par', label: 'Paris' }] },
    ],
  },
  {
    value: 'as',
    label: 'Asia',
    children: [{ value: 'jp', label: 'Japan', disabled: true, children: [{ value: 'tky', label: 'Tokyo' }] }],
  },
  { value: 'an', label: 'Antarctica' },
];

@Component({
  imports: [WrCascader],
  template: `
    <wr-cascader
      placeholder="Pick a place"
      ariaLabel="Place"
      [options]="options()"
      [(value)]="picked"
      [changeOnSelect]="changeOnSelect()"
      [disabled]="disabled()"
      [readonly]="readonly()"
      [clearable]="clearable()"
    />
  `,
})
class Host {
  readonly options = signal<readonly WrCascaderOption[]>(OPTIONS);
  readonly picked = signal<unknown>([]);
  readonly changeOnSelect = signal(false);
  readonly disabled = signal(false);
  readonly readonly = signal(false);
  readonly clearable = signal(true);
}

/** The opt-in: the panel takes focus as it opens. */
@Component({
  imports: [WrCascader],
  template: `<wr-cascader ariaLabel="Place" [autoFocus]="true" [options]="options" [(value)]="picked" />`,
})
class AutoFocusHost {
  readonly options = OPTIONS;
  readonly picked = signal<unknown>(['as']);
}

/**
 * A cascader is a combobox whose popup is a `role="tree"`, drawn as one
 * `role="group"` COLUMN per level, and
 * its value is the whole path rather than the node — so "picked Berlin" means
 * `['eu', 'de', 'ber']`, and a consumer reading only the last segment loses the
 * context that made it meaningful.
 *
 * The panel holds ONE tab stop, as in the APG tree pattern: the option the user
 * moved to, else the selected path's leaf, else the first enabled root carries
 * `tabindex="0"`, every other option `-1`, and the arrows move the stop with the
 * caret. Until v15 every enabled option was its own stop, so a deep tree was a
 * Tab per option to cross; the shape is a contract, pinned here both ways.
 */
describe('WrCascader', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (): HTMLElement => root().querySelector<HTMLElement>('[role="combobox"]')!;
  // `wr-cascader-panel`, not `wr-cascader__panel` — the panel is its own block
  // rather than an element of the host, because it lives in the overlay. Getting
  // this wrong makes every "it closed" assertion pass without looking at
  // anything, which is how two of them here were green before it was checked.
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-cascader-panel');
  const columns = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-cascader__col')];
  const optionsIn = (col: number): HTMLElement[] => [
    ...columns()[col].querySelectorAll<HTMLElement>('[role="treeitem"]'),
  ];
  const optionFor = (label: string): HTMLElement | undefined =>
    [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(o => o.textContent.trim() === label);
  const picked = (): unknown => fixture.componentInstance.picked();
  const shownLabel = (): string | undefined => root().querySelector('.wr-cascader__value')?.textContent?.trim();

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };
  const choose = (label: string): void => {
    optionFor(label)!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  describe('the trigger', () => {
    it('presents a combobox that promises the tree it opens', () => {
      // NOT `menu`, and the distinction is the whole point of this shape: a
      // combobox's popup may be a listbox, a tree, a grid or a dialog, and
      // nothing else. axe cannot see the difference — `menu` is a valid token
      // for the global `aria-haspopup` — so this assertion is the only guard.
      expect(trigger().getAttribute('aria-haspopup')).toBe('tree');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(trigger().getAttribute('aria-label')).toBe('Place');
    });

    it('shows the placeholder until something is chosen', () => {
      expect(root().querySelector('.wr-cascader__placeholder')!.textContent.trim()).toBe('Pick a place');
    });

    it('flips aria-expanded and points at the panel it opened', () => {
      open();

      expect(trigger().getAttribute('aria-expanded')).toBe('true');
      const controls = trigger().getAttribute('aria-controls');
      expect(controls).toBeTruthy();
      expect(document.getElementById(controls!)).not.toBeNull();
    });

    it('does not open while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(panel()).toBeNull();
    });
  });

  /**
   * The way IN, which the component did not have. The pane is appended to `<body>`,
   * so an open panel with the caret still on the trigger put every option after the
   * whole rest of the page in tab order — the same defect `wr-tree` and
   * `wr-context-menu` were fixed for. Nothing here sends a key to an option directly:
   * each case starts from `document.activeElement`, or it would answer the same for a
   * working component and a broken one.
   */
  describe('the keyboard way in', () => {
    const openOnly = async (): Promise<void> => {
      trigger().focus();
      trigger().click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    /** Open, then ArrowDown on the trigger: the caret is on the panel's tab stop. */
    const openAndSettle = async (): Promise<void> => {
      await openOnly();
      press('ArrowDown');
    };

    const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      trigger().dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };

    it('asks for a visible ring on the option an arrow moves to', async () => {
      await openOnly();
      const stop = document.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')!;
      const focus = vi.spyOn(stop, 'focus');

      press('ArrowDown');

      expect(focus).toHaveBeenCalledWith({ focusVisible: true });
      expect(document.activeElement).toBe(stop);
    });

    it('clears from the keyboard — Backspace on the closed trigger is the ×', () => {
      fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
      fixture.detectChanges();
      expect(root().querySelector('.wr-cascader__clear')).not.toBeNull();

      // The × is a `tabindex="-1"` span inside this button, and a keydown goes to
      // the focused element — so the Enter/Space bindings it carried could never
      // fire, and clearing was pointer-only. WCAG 2.1.1.
      const event = press('Backspace');

      expect(event.defaultPrevented).toBe(true);
      expect(picked()).toEqual([]);
      expect(root().querySelector('.wr-cascader__clear')).toBeNull();
    });

    it('offers no keyboard twin of a × the consumer turned off', () => {
      fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
      fixture.componentInstance.clearable.set(false);
      fixture.detectChanges();

      const event = press('Backspace');

      expect(event.defaultPrevented).toBe(false);
      expect(picked()).toEqual(['eu', 'de', 'ber']);
    });

    it('will not clear while read-only, or claim the key with nothing to clear', () => {
      fixture.componentInstance.picked.set(['an']);
      fixture.componentInstance.readonly.set(true);
      fixture.detectChanges();

      press('Backspace');
      expect(picked()).toEqual(['an']);

      fixture.componentInstance.readonly.set(false);
      fixture.componentInstance.picked.set([]);
      fixture.detectChanges();

      // Nothing selected, so the key is not ours to swallow.
      expect(press('Backspace').defaultPrevented).toBe(false);
    });

    it('leaves the caret on the trigger when a click or a key opens the panel', async () => {
      await openOnly();
      expect(panel()).not.toBeNull();
      expect(document.activeElement).toBe(trigger());
      expect(trigger().getAttribute('aria-expanded')).toBe('true');

      press('Escape');
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger());

      for (const key of ['ArrowDown', 'ArrowUp']) {
        press(key);
        await fixture.whenStable();
        fixture.detectChanges();
        expect(panel(), key).not.toBeNull();
        expect(document.activeElement, key).toBe(trigger());
        press('Escape');
      }
    });

    it('moves into the open panel on ArrowDown, ArrowUp or Tab from the trigger', async () => {
      for (const key of ['ArrowDown', 'ArrowUp', 'Tab']) {
        await openOnly();
        const event = press(key);
        expect(event.defaultPrevented, key).toBe(true);
        expect(document.activeElement, key).toBe(optionFor('Europe'));
        press('Escape');
        expect(document.activeElement, key).toBe(trigger());
      }
    });

    it('closes on Shift+Tab from the trigger and lets the browser move on', async () => {
      await openOnly();
      const event = press('Tab', { shiftKey: true });
      expect(event.defaultPrevented).toBe(false);
      expect(panel()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('jumps to an option by a letter typed on the trigger', async () => {
      await openOnly();
      expect(press('a').defaultPrevented).toBe(true);
      expect(document.activeElement).toBe(optionFor('Asia'));
    });

    it('focuses the chosen option as the panel opens under autoFocus', async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(AutoFocusHost) as unknown as typeof fixture;
      fixture.detectChanges();

      await openOnly();
      expect(document.activeElement).toBe(optionFor('Asia'));
    });

    it('lands on the option already chosen, not on the first one', async () => {
      fixture.componentInstance.picked.set(['as']);
      fixture.detectChanges();

      await openAndSettle();

      expect(document.activeElement).toBe(optionFor('Asia'));
    });

    it("lands on the chosen path's LEAF, not on the root it starts from", async () => {
      // The roving stop opens where the value is. Landing on "Europe" left a reader
      // three arrow presses from the choice the trigger had just announced.
      fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
      fixture.detectChanges();

      await openAndSettle();

      expect(document.activeElement).toBe(optionFor('Berlin'));
      expect(optionFor('Berlin')!.getAttribute('tabindex')).toBe('0');
    });

    it('opens on ArrowDown from the trigger', async () => {
      expect(press('ArrowDown').defaultPrevented).toBe(true);
      await fixture.whenStable();
      fixture.detectChanges();

      expect(panel()).not.toBeNull();
      expect(document.activeElement).not.toBe(optionFor('Europe'));
      press('ArrowDown');
      expect(document.activeElement).toBe(optionFor('Europe'));
    });

    it('opens on ArrowUp and on Alt+ArrowDown, the combobox spellings of the same thing', async () => {
      press('ArrowUp');
      await fixture.whenStable();
      expect(panel()).not.toBeNull();

      press('Escape');
      fixture.detectChanges();

      press('ArrowDown', { altKey: true });
      await fixture.whenStable();
      expect(panel()).not.toBeNull();
    });

    it('closes and leaves from the trigger on Tab, from wherever the caret stands', async () => {
      // The pane sits at the end of `<body>`, so the browser's Tab out of it went to
      // the top of the page with the panel still open. The panel holds one tab stop,
      // so EVERY Tab inside it leaves, either way round — from the first option too,
      // which under the old stop-per-option shape tabbed to its neighbour instead.
      // jsdom has no Tab of its own, so this asserts where focus stands when the
      // browser's Tab runs. It also lays nothing out, so every option is given a box:
      // without one a focus walk would drop every option but the focused one and
      // leave on any Tab, which is the answer under test.
      vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);
      try {
        for (const shiftKey of [false, true]) {
          await openAndSettle();
          expect(document.activeElement).toBe(optionFor('Europe'));

          const event = new KeyboardEvent('keydown', { key: 'Tab', shiftKey, bubbles: true, cancelable: true });
          document.activeElement!.dispatchEvent(event);
          fixture.detectChanges();

          expect(event.defaultPrevented, `shift ${shiftKey}`).toBe(false);
          expect(panel(), `shift ${shiftKey}`).toBeNull();
          expect(document.activeElement, `shift ${shiftKey}`).toBe(trigger());
        }
      } finally {
        vi.restoreAllMocks();
      }
    });

    describe('the tree keys inside the panel', () => {
      // Sent to whatever holds focus, never to an option picked by hand — or a
      // panel that ignored the keys would pass by moving nothing.
      const key = (k: string): KeyboardEvent => {
        const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(event);
        fixture.detectChanges();
        return event;
      };
      const focused = (): string | undefined => document.activeElement?.textContent?.trim();

      it('moves within a column on Up / Down and to its ends on Home / End', async () => {
        await openAndSettle();
        expect(focused()).toBe('Europe');

        expect(key('ArrowDown').defaultPrevented).toBe(true);
        expect(focused()).toBe('Asia');
        key('ArrowDown');
        expect(focused()).toBe('Antarctica');
        // A tree does not wrap.
        key('ArrowDown');
        expect(focused()).toBe('Antarctica');
        key('Home');
        expect(focused()).toBe('Europe');
        key('ArrowUp');
        expect(focused()).toBe('Europe');
        key('End');
        expect(focused()).toBe('Antarctica');
      });

      it('opens a branch and steps into it on ArrowRight, and back out on ArrowLeft', async () => {
        await openAndSettle();

        key('ArrowRight');
        await fixture.whenStable();
        expect(columns()).toHaveLength(2);
        expect(focused()).toBe('Germany');
        expect(optionFor('Europe')!.getAttribute('aria-expanded')).toBe('true');
        // Navigation, not a choice.
        expect(picked()).toEqual([]);

        key('ArrowRight');
        await fixture.whenStable();
        expect(focused()).toBe('Berlin');

        key('ArrowLeft');
        expect(focused()).toBe('Germany');
        key('ArrowLeft');
        expect(focused()).toBe('Europe');
        // From a root, the inline-start arrow closes the column it opened.
        key('ArrowLeft');
        expect(columns()).toHaveLength(1);
      });

      it('skips a disabled option and never steps into its children', async () => {
        await openAndSettle();
        key('ArrowDown');
        key('ArrowRight');
        await fixture.whenStable();

        // Japan is the only child of Asia, and it is disabled.
        expect(focused()).toBe('Asia');
        optionFor('Asia')!.focus();
        key('ArrowDown');
        expect(focused()).toBe('Antarctica');
      });

      it('commits on Space without scrolling the page under the panel', async () => {
        await openAndSettle();
        key('End');

        const event = key(' ');

        expect(event.defaultPrevented).toBe(true);
        expect(picked()).toEqual(['an']);
      });

      it('moves to an option by its first letters, and cycles on a repeated one', async () => {
        await openAndSettle();
        key('ArrowRight');
        await fixture.whenStable();
        expect(focused()).toBe('Germany');

        // Shift is how a capital is typed, so it must not stop the search.
        const event = new KeyboardEvent('keydown', { key: 'F', shiftKey: true, bubbles: true, cancelable: true });
        document.activeElement!.dispatchEvent(event);
        fixture.detectChanges();
        expect(event.defaultPrevented).toBe(true);
        expect(focused()).toBe('France');

        // A letter nothing in the column starts with moves nothing.
        key('z');
        expect(focused()).toBe('France');
      });

      it('runs a type-ahead on the letters typed in a row, and starts over after a pause', async () => {
        fixture.componentInstance.options.set([
          { value: 'a', label: 'Alpha' },
          { value: 'b', label: 'Beta' },
          { value: 'ba', label: 'Bar' },
          { value: 'bo', label: 'Bob' },
        ]);
        fixture.detectChanges();
        const now = vi.spyOn(Date, 'now').mockReturnValue(1_000);
        try {
          await openAndSettle();
          expect(focused()).toBe('Alpha');

          key('b');
          expect(focused()).toBe('Beta');
          // The same letter again cycles rather than spelling "bb".
          key('b');
          expect(focused()).toBe('Bar');
          // A pause, then "bo": a new run, which keeps going until it matches.
          now.mockReturnValue(2_000);
          key('b');
          key('o');
          expect(focused()).toBe('Bob');
        } finally {
          now.mockRestore();
        }
      });

      it('mirrors the inline arrows under RTL', async () => {
        TestBed.inject(Directionality).valueSignal.set('rtl');
        await openAndSettle();

        key('ArrowLeft');
        await fixture.whenStable();
        expect(focused()).toBe('Germany');
        key('ArrowRight');
        expect(focused()).toBe('Europe');
      });
    });

    it('leaves a key it does not own to the page', () => {
      expect(press('a').defaultPrevented).toBe(false);
      expect(panel()).toBeNull();
    });

    it('does not open from the keyboard while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      expect(press('ArrowDown').defaultPrevented).toBe(false);
      expect(panel()).toBeNull();
    });
  });

  describe('columns', () => {
    it('says there are no options when the list is empty', () => {
      fixture.componentInstance.options.set([]);
      fixture.detectChanges();
      open();

      expect(columns()).toHaveLength(1);
      expect(optionsIn(0).map(o => o.textContent.trim())).toEqual(['No options']);
      expect(optionsIn(0)[0].getAttribute('aria-disabled')).toBe('true');
    });

    it('opens with the roots in a single column', () => {
      open();

      expect(columns()).toHaveLength(1);
      expect(optionsIn(0).map(o => o.textContent.trim())).toEqual(['Europe', 'Asia', 'Antarctica']);
    });

    it('adds a column per level as a branch is chosen', () => {
      open();
      choose('Europe');
      expect(columns()).toHaveLength(2);

      choose('Germany');
      expect(columns()).toHaveLength(3);
      expect(optionsIn(2).map(o => o.textContent.trim())).toEqual(['Berlin']);
    });

    it('replaces the deeper columns when a sibling is chosen instead', () => {
      open();
      choose('Europe');
      choose('Germany');
      expect(optionsIn(2).map(o => o.textContent.trim())).toEqual(['Berlin']);

      choose('France');

      // Switching branch has to prune what was under the old one, or the panel
      // shows a path that no longer exists.
      expect(columns()).toHaveLength(3);
      expect(optionsIn(2).map(o => o.textContent.trim())).toEqual(['Paris']);
    });

    it('says which options go deeper, and which of them is open', () => {
      open();

      // The chevron beside a branch is `aria-hidden`, so without this the only
      // difference between "Europe" and "Antarctica" is a graphic.
      expect(optionFor('Europe')!.getAttribute('aria-expanded')).toBe('false');

      // A leaf promises nothing. Absent rather than `false`: `aria-expanded`
      // on a treeitem that opens nothing states a collapsed subtree exists.
      expect(optionFor('Antarctica')!.getAttribute('aria-expanded')).toBeNull();

      choose('Europe');

      expect(optionFor('Europe')!.getAttribute('aria-expanded')).toBe('true');
      // The sibling is still collapsed — one branch open, not the whole level.
      expect(optionFor('Asia')!.getAttribute('aria-expanded')).toBe('false');
    });

    it('collapses the branch it left when a sibling takes over', () => {
      open();
      choose('Europe');
      choose('Germany');
      expect(optionFor('Germany')!.getAttribute('aria-expanded')).toBe('true');

      choose('France');

      // `columns()` prunes the column Germany owned, so a lingering `true`
      // would name a submenu that is no longer in the document.
      expect(optionFor('Germany')!.getAttribute('aria-expanded')).toBe('false');
      expect(optionFor('France')!.getAttribute('aria-expanded')).toBe('true');
    });

    it('states the depth the DOM cannot, and the position within it', () => {
      open();
      choose('Europe');
      choose('Germany');

      // The columns are SIBLINGS, so ancestry represents no level at all —
      // without aria-level every option in the panel reads as level 1 and the
      // hierarchy the component exists to express is invisible.
      expect(optionFor('Europe')!.getAttribute('aria-level')).toBe('1');
      expect(optionFor('Germany')!.getAttribute('aria-level')).toBe('2');
      expect(optionFor('Berlin')!.getAttribute('aria-level')).toBe('3');

      // The set is per column, not per panel.
      expect(optionFor('Europe')!.getAttribute('aria-setsize')).toBe('3');
      expect(optionFor('Europe')!.getAttribute('aria-posinset')).toBe('1');
      expect(optionFor('Antarctica')!.getAttribute('aria-posinset')).toBe('3');
      expect(optionFor('Germany')!.getAttribute('aria-setsize')).toBe('2');
      expect(optionFor('France')!.getAttribute('aria-posinset')).toBe('2');
    });

    it('names each column after the option whose children it holds', () => {
      open();
      choose('Europe');

      // Nothing in the markup says the second column belongs to "Europe" —
      // they are siblings. Column 0 has no parent and stays unnamed.
      expect(columns()[0].getAttribute('aria-labelledby')).toBeNull();
      const named = columns()[1].getAttribute('aria-labelledby');
      expect(document.getElementById(named!)).toBe(optionFor('Europe')!);

      // And the branch points back, which is what makes `aria-expanded` refer
      // to something when the expanded content is not a descendant.
      expect(optionFor('Europe')!.getAttribute('aria-controls')).toBe(columns()[1].id);
    });

    it('never points aria-controls at a column that is not on screen', () => {
      open();

      // Collapsed: no reference at all. A dangling one is a violation the
      // moment `aria-expanded` says true, so the two ride one invariant.
      expect(optionFor('Europe')!.getAttribute('aria-controls')).toBeNull();

      choose('Europe');
      choose('Germany');
      choose('France');

      // Switching branch prunes Germany's column — its reference goes with it.
      expect(optionFor('Germany')!.getAttribute('aria-controls')).toBeNull();
      expect(document.getElementById(optionFor('France')!.getAttribute('aria-controls')!)).not.toBeNull();
    });

    it('marks what can be chosen, and separates it from where the user walked', () => {
      open();
      choose('Europe');

      // `--active` is navigation; `aria-selected` is the commitment. They
      // diverge for the whole walk down, and agree only once a leaf lands.
      expect(optionFor('Europe')!.classList.contains('wr-cascader__opt--active')).toBe(true);
      // A branch cannot be chosen while `changeOnSelect` is off — absent, not
      // `false`, because ARIA reads a missing aria-selected as "not selectable".
      expect(optionFor('Europe')!.getAttribute('aria-selected')).toBeNull();
      // Germany is a branch too, so it is silent for the same reason.
      expect(optionFor('Germany')!.getAttribute('aria-selected')).toBeNull();
      // A LEAF always can be chosen, so it says so even while it is not the
      // choice — that is the signal a missing attribute would destroy.
      expect(optionFor('Antarctica')!.getAttribute('aria-selected')).toBe('false');

      choose('Germany');

      // The leaf is on screen and choosable, and says so before it is chosen.
      expect(optionFor('Berlin')!.getAttribute('aria-selected')).toBe('false');

      choose('Berlin');
      // Choosing a leaf commits and CLOSES, so nothing is in the DOM to read —
      // reopening is what puts the committed path back on screen.
      open();

      expect(optionFor('Berlin')!.getAttribute('aria-selected')).toBe('true');
      expect(optionFor('Antarctica')!.getAttribute('aria-selected')).toBe('false');
    });

    it('makes a branch selectable in ARIA once changeOnSelect says it is', () => {
      fixture.componentInstance.changeOnSelect.set(true);
      fixture.detectChanges();
      open();

      // The one binding that gives the changeOnSelect contract an ARIA
      // expression, in both directions.
      expect(optionFor('Europe')!.getAttribute('aria-selected')).toBe('false');

      choose('Europe');

      expect(optionFor('Europe')!.getAttribute('aria-selected')).toBe('true');

      choose('Germany');

      // Only the TERMINAL of the path is selected. The ancestors carry the path
      // through `aria-expanded` instead, which is what makes a tree the right
      // shape for a path-valued control — and this is the only configuration
      // that can prove it, since a committable non-terminal needs branches to
      // be committable in the first place.
      expect(optionFor('Germany')!.getAttribute('aria-selected')).toBe('true');
      expect(optionFor('Europe')!.getAttribute('aria-selected')).toBe('false');
      expect(optionFor('Europe')!.getAttribute('aria-expanded')).toBe('true');
    });

    it('keeps exactly one tab stop in the panel, and moves it with the caret', async () => {
      const stops = (): string[] =>
        [...document.querySelectorAll<HTMLElement>('[role="treeitem"][tabindex="0"]')].map(o => o.textContent.trim());
      const key = (k: string): void => {
        document.activeElement!.dispatchEvent(
          new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true })
        );
        fixture.detectChanges();
      };

      trigger().click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true }));

      // One stop, on the first root while nothing is chosen.
      expect(stops()).toEqual(['Europe']);
      expect(optionFor('Asia')!.getAttribute('tabindex')).toBe('-1');

      key('ArrowDown');
      expect(stops()).toEqual(['Asia']);

      key('ArrowUp');
      key('ArrowRight');
      await fixture.whenStable();
      fixture.detectChanges();
      // Two columns on screen, still one stop between them — where the caret is.
      expect(columns()).toHaveLength(2);
      expect(stops()).toEqual(['Germany']);
      expect(optionFor('Europe')!.getAttribute('tabindex')).toBe('-1');

      // A click moves it too: the stop follows focus, whatever moved it.
      optionFor('France')!.focus();
      fixture.detectChanges();
      expect(stops()).toEqual(['France']);
    });

    it('never puts the tab stop on a disabled option', () => {
      fixture.componentInstance.options.set([
        { value: 'x', label: 'Closed', disabled: true },
        { value: 'y', label: 'Open' },
      ]);
      fixture.detectChanges();
      open();

      expect(optionFor('Closed')!.getAttribute('tabindex')).toBe('-1');
      expect(optionFor('Open')!.getAttribute('tabindex')).toBe('0');
    });
  });

  describe('choosing', () => {
    it('commits the whole PATH when a leaf is reached, and closes', () => {
      open();
      choose('Europe');
      choose('Germany');
      choose('Berlin');

      // The path, not the leaf: 'ber' alone would not say which country.
      expect(picked()).toEqual(['eu', 'de', 'ber']);
      expect(panel()).toBeNull();
    });

    /**
     * Opening moves the caret onto the panel's tab stop, so on the keyboard it is
     * INSIDE the pane by design — and picking a leaf is what closes it. Disposing
     * without handing focus back dropped it on `<body>` on the SUCCESS path,
     * leaving a keyboard user who had just chosen a value to Tab from the top
     * of the document to get back to the control.
     */
    it('gives focus back to the trigger when a pick closes the panel', () => {
      open();
      choose('Europe');
      choose('Germany');
      const leaf = optionFor('Berlin')!;
      leaf.focus();
      leaf.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(panel()).toBeNull();
      expect(document.activeElement, 'focus was stranded on <body>').toBe(trigger());
    });

    it('commits a childless root as a one-segment path', () => {
      open();
      choose('Antarctica');

      expect(picked()).toEqual(['an']);
      expect(panel()).toBeNull();
    });

    it('commits nothing on the way down by default', () => {
      open();
      choose('Europe');

      // A branch is navigation, not a choice — committing here would fire a
      // bound form field once per level on the way to the answer.
      expect(picked()).toEqual([]);
      expect(panel()).not.toBeNull();
    });

    it('commits at every level when changeOnSelect is on, and stays open', () => {
      fixture.componentInstance.changeOnSelect.set(true);
      fixture.detectChanges();
      open();

      choose('Europe');
      expect(picked()).toEqual(['eu']);
      // Still open: the user may want to go deeper, and a parent commit is not
      // the end of the interaction.
      expect(panel()).not.toBeNull();

      choose('Germany');
      expect(picked()).toEqual(['eu', 'de']);
    });

    it('refuses a disabled option, and says it is disabled', () => {
      open();
      choose('Asia');

      const japan = optionFor('Japan')!;
      expect(japan.getAttribute('aria-disabled')).toBe('true');
      expect(japan.getAttribute('tabindex')).toBe('-1');

      japan.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();

      expect(picked()).toEqual([]);
      // And it must not open its children either.
      expect(optionFor('Tokyo')).toBeUndefined();
    });

    it('commits from the keyboard too', () => {
      open();
      optionFor('Antarctica')!.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      expect(picked()).toEqual(['an']);
    });
  });

  describe('the chosen value', () => {
    it('shows the path on the trigger', () => {
      open();
      choose('Europe');
      choose('Germany');
      choose('Berlin');

      const label = shownLabel() ?? '';
      expect(label).toContain('Europe');
      expect(label).toContain('Berlin');
    });

    it('clears back to the placeholder', () => {
      open();
      choose('Antarctica');
      expect(picked()).toEqual(['an']);

      root().querySelector<HTMLElement>('.wr-cascader__clear')!.click();
      fixture.detectChanges();

      expect(picked()).toEqual([]);
      expect(root().querySelector('.wr-cascader__placeholder')).not.toBeNull();
    });

    it('offers no clear button while there is nothing to clear', () => {
      expect(root().querySelector('.wr-cascader__clear')).toBeNull();
    });

    /**
     * A bound path is DISPLAYED in every state that cannot change it. An empty
     * read-only trigger on the all-components page was read as the component
     * dropping its value; it was the page, which bound every state to one signal
     * and cleared it from another demo. These two pin the half the component owns.
     */
    it('shows a bound path while read-only, and offers nothing that would change it', () => {
      fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
      fixture.componentInstance.readonly.set(true);
      fixture.detectChanges();

      expect(shownLabel()).toBe('Europe / Germany / Berlin');
      expect(root().querySelector('.wr-cascader__placeholder')).toBeNull();
      expect(root().querySelector('.wr-cascader__clear')).toBeNull();
      expect(trigger().getAttribute('aria-readonly')).toBe('true');
    });

    it('shows a path bound before its options arrived, once they do', () => {
      fixture.componentInstance.options.set([]);
      fixture.componentInstance.picked.set(['eu', 'fr', 'par']);
      fixture.componentInstance.readonly.set(true);
      fixture.detectChanges();

      // No option to name the path yet, so the trigger shows its placeholder rather
      // than printing raw values.
      expect(shownLabel()).toBeUndefined();
      expect(root().querySelector('.wr-cascader__placeholder')?.textContent?.trim()).toBe('Pick a place');

      fixture.componentInstance.options.set(OPTIONS);
      fixture.detectChanges();

      expect(shownLabel()).toBe('Europe / France / Paris');
      expect(picked()).toEqual(['eu', 'fr', 'par']);
    });

    it('carries the public BEM classes', () => {
      expect(root().querySelector('wr-cascader')!.className).toContain('wr-cascader');
    });
  });
});

/**
 * A flip of the reading direction while the panel is OPEN.
 *
 * The CDK reads the direction once, as a string, when an overlay is created and
 * writes it as the host's `dir` on attach; `updatePosition()` never touches it
 * again. A cascader is the worst case for that, because its columns cascade
 * INLINE-wards: a panel left behind on the old direction spills its levels the
 * opposite way from the page that opened it.
 *
 * Both halves are asserted, because only one of them is visible in the markup:
 * the `dir` attribute is what every logical CSS rule inside the pane reads, and
 * the anchored edge is what says the CDK re-resolved the position rather than
 * merely relabelling the box.
 */
describe('WrCascader follows a direction flip while its panel is open', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-cascader-overlay');
  /**
   * `panelClass` lands on the PANE; the `dir` attribute and the position styles
   * are written on the host wrapper around it, so that is what these read.
   */
  const overlayHost = (): HTMLElement => pane()!.parentElement!;
  /**
   * jsdom gives every element a 0×0 rect, so there are no coordinates to
   * compare — what survives is which viewport edge the CDK anchored the box to,
   * and that is decided by `start` resolving against the overlay's direction.
   */
  const anchoredEdge = (): [string, string] => [overlayHost().style.left, overlayHost().style.right];

  /** A signal write is state, not an event: it lands on the next change detection. */
  const flipTo = (direction: Direction): void => {
    TestBed.inject(Directionality).valueSignal.set(direction);
    TestBed.tick();
    fixture.detectChanges();
  };

  const open = (): void => {
    trigger().click();
    fixture.detectChanges();
  };

  const escape = (): void => {
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('rewrites the open panel’s `dir`', () => {
    open();
    expect(overlayHost().getAttribute('dir')).toBe('ltr');

    flipTo('rtl');

    expect(overlayHost().getAttribute('dir')).toBe('rtl');
  });

  it('re-anchors the panel against the direction just set', () => {
    open();
    expect(anchoredEdge()).toEqual(['0px', 'auto']);

    flipTo('rtl');

    // `setDirection()` rewrites the attribute and nothing else — without the
    // reposition that follows it, the panel keeps hanging off the edge the
    // direction it left resolved `start` to.
    expect(anchoredEdge()).toEqual(['auto', '0px']);
  });

  it('gives a panel reopened after a flip a follower of its own', () => {
    open();
    escape();
    expect(pane()).toBeNull();

    // The follower went down with the disposed ref; nothing here may write
    // through it. Reopening is always a NEW ref in this library, so the second
    // panel has to install its own.
    flipTo('rtl');
    open();
    expect(overlayHost().getAttribute('dir')).toBe('rtl');

    flipTo('ltr');

    expect(overlayHost().getAttribute('dir')).toBe('ltr');
  });
});

/**
 * The width floor gives way to the layout. `--wr-cascader-min-width` used to be a
 * `min-width` on the TRIGGER, which no width on the host could beat: a cascader
 * given `width: 6rem` drew a 192px trigger inside a 96px host, and one in a
 * narrow grid cell or flex row overhung it. The floor is now a zero-height
 * spacer in a one-column grid on the host — the shape `wr-select` uses.
 *
 * jsdom has no layout, so nothing here can measure a width. What a spec CAN
 * hold is the rendered DOM the geometry rests on: the trigger is the host's only
 * element, so the spacer is the column's only other item. The widths were
 * measured in a real browser.
 */
describe('WrCascader width floor', () => {
  it('renders the trigger as the host’s only element', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const host = (fixture.nativeElement as HTMLElement).querySelector('wr-cascader')!;
    expect([...host.children].map(child => `${child.tagName}.${child.classList[0]}`)).toEqual([
      'BUTTON.wr-cascader__trigger',
    ]);
    fixture.destroy();
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms field takes the user to its
 * control. Without a `focus()` of its own the directive calls `focus()` on the
 * HOST, and `<wr-cascader>` is not focusable, so nothing moved. The trigger is
 * the tab stop, and focusing it is not a request to browse: the panel stays shut.
 */
describe('WrCascader focused by its bound field', () => {
  @Component({
    imports: [FormField, WrCascader],
    template: `<wr-cascader ariaLabel="Place" [options]="options" [formField]="f.place" />`,
  })
  class FocusHost {
    readonly options = OPTIONS;
    private readonly model = signal<{ place: string[] }>({ place: [] });
    readonly f = form(this.model);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FocusHost>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FocusHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('focuses the trigger, without opening the panel', () => {
    fixture.componentInstance.f.place().focusBoundControl();
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const trigger = root.querySelector<HTMLButtonElement>('.wr-cascader__trigger')!;
    expect(document.activeElement).toBe(trigger);
    expect(root.querySelector('wr-cascader')!.contains(document.activeElement)).toBe(true);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('[role="tree"]')).toBeNull();
  });
});

describe('WrCascader open and close from code', () => {
  @Component({
    imports: [WrCascader],
    template: `<wr-cascader
      ariaLabel="Place"
      [options]="options"
      [disabled]="disabled()"
      [readonly]="readonly()"
      (opened)="opened.update(n => n + 1)"
      (closed)="closed.update(n => n + 1)"
    />`,
  })
  class ApiHost {
    readonly control = viewChild.required(WrCascader);
    readonly disabled = signal(false);
    readonly readonly = signal(false);
    readonly opened = signal(0);
    readonly closed = signal(0);
    readonly options = OPTIONS;
  }

  let fixture: ComponentFixture<ApiHost>;

  const host = (): ApiHost => fixture.componentInstance;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-cascader-panel');
  const counts = (): [number, number] => [host().opened(), host().closed()];
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ApiHost);
    await settle();
  });

  afterEach(() => fixture.destroy());

  it('opens on open() and emits opened once', async () => {
    host().control().open();
    await settle();

    expect(panel()).not.toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(counts()).toEqual([1, 0]);
  });

  it('emits nothing for an open() while open or a close() while closed', async () => {
    host().control().close();
    await settle();
    expect(counts()).toEqual([0, 0]);

    host().control().open();
    await settle();
    host().control().open();
    await settle();
    expect(counts()).toEqual([1, 0]);
  });

  it('closes on close() and emits closed once', async () => {
    host().control().open();
    await settle();
    host().control().close();
    await settle();

    expect(panel()).toBeNull();
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(counts()).toEqual([1, 1]);
  });

  it('reports the open state through a read-only isOpen()', async () => {
    const control = host().control();
    const escape = (): boolean =>
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    const clickOutside = (): boolean =>
      document.body.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));

    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    expect(control.isOpen()).toBe(true);
    control.close();
    await settle();
    expect(control.isOpen()).toBe(false);

    trigger().click();
    await settle();
    expect(control.isOpen()).toBe(true);
    escape();
    await settle();
    expect(control.isOpen()).toBe(false);

    control.open();
    await settle();
    clickOutside();
    await settle();
    expect(control.isOpen()).toBe(false);

    // @ts-expect-error -- `isOpen` is a read-only signal: `open()` and `close()` change it
    const write: unknown = control.isOpen.set;
    expect(write).toBeUndefined();
  });

  it('emits for a click on the trigger and for Escape', async () => {
    trigger().click();
    await settle();
    expect(counts()).toEqual([1, 0]);

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    await settle();
    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('refuses open() while disabled', async () => {
    host().disabled.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('refuses open() while readonly', async () => {
    host().readonly.set(true);
    await settle();
    host().control().open();
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([0, 0]);
  });

  it('emits closed when the control is disabled under an open panel', async () => {
    host().control().open();
    await settle();
    host().disabled.set(true);
    await settle();

    expect(panel()).toBeNull();
    expect(counts()).toEqual([1, 1]);
  });

  it('does not emit from a host destroyed while open', async () => {
    host().control().open();
    await settle();
    const before = host();
    fixture.destroy();

    expect(panel()).toBeNull();
    expect([before.opened(), before.closed()]).toEqual([1, 0]);
  });
});

@Component({
  imports: [WrCascader, WrFormField],
  template: `
    <wr-form-field label="Place" [required]="required()"><wr-cascader [options]="options" /></wr-form-field>
  `,
})
class RequiredHost {
  readonly options = OPTIONS;
  readonly required = signal(true);
}

describe('WrCascader aria-required', () => {
  it('marks the combobox while the field is required', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(RequiredHost);
    fixture.detectChanges();
    const trigger = (fixture.nativeElement as HTMLElement).querySelector('[role="combobox"]')!;
    expect(trigger.getAttribute('aria-required')).toBe('true');

    fixture.componentInstance.required.set(false);
    fixture.detectChanges();
    expect(trigger.hasAttribute('aria-required')).toBe(false);
    fixture.destroy();
  });
});
