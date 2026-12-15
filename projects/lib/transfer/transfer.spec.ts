import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly } from '@angular/forms/signals';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrTransfer } from './transfer';
import type { WrTransferItem } from './types';

const ITEMS: readonly WrTransferItem[] = [
  { value: 'read', label: 'Read' },
  { value: 'write', label: 'Write' },
  { value: 'delete', label: 'Delete' },
  { value: 'audit', label: 'Audit', disabled: true },
];

@Component({
  imports: [WrTransfer],
  template: `
    <wr-transfer
      [items]="items()"
      [value]="granted()"
      [searchable]="searchable()"
      [disabled]="disabled()"
      (valueChange)="granted.set($event)"
      (touch)="touched = touched + 1"
    />
  `,
})
class Host {
  readonly items = signal<readonly WrTransferItem[]>(ITEMS);
  readonly granted = signal<readonly unknown[]>([]);
  readonly searchable = signal(false);
  readonly disabled = signal(false);
  touched = 0;

  /** What a classic-forms bridge does on reset, whatever the declared type says. */
  writeNull(): void {
    this.granted.set(null as unknown as readonly unknown[]);
  }
}

/**
 * The value is the RIGHT pane and nothing else: the checked boxes inside a pane
 * are transient staging, which is what makes the interesting failures possible —
 * staging and the value can disagree, and so can staging and what the pane is
 * actually showing.
 *
 * The panes are plain `<ul>`s of checkboxes on purpose (a `role="option"` may not
 * contain an interactive control, and the axe gate says so), so these specs pin
 * the ABSENCE of listbox semantics too — otherwise a future "improvement" reads
 * as an obvious win instead of a regression.
 */
describe('WrTransfer', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const panes = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-transfer__pane')];
  const rowLabels = (side: 0 | 1): string[] =>
    [...panes()[side].querySelectorAll('.wr-transfer__item .wr-checkbox__text')].map(el => el.textContent.trim());
  const rowBoxes = (side: 0 | 1): HTMLInputElement[] => [
    ...panes()[side].querySelectorAll<HTMLInputElement>('.wr-transfer__item input.wr-checkbox__input'),
  ];
  const headBox = (side: 0 | 1): HTMLInputElement =>
    panes()[side].querySelector<HTMLInputElement>('.wr-transfer__head input.wr-checkbox__input')!;
  const buttons = (): HTMLButtonElement[] => [...root().querySelectorAll<HTMLButtonElement>('button')];
  const toRight = (): HTMLButtonElement => buttons()[0];
  const toLeft = (): HTMLButtonElement => buttons()[1];
  const granted = (): readonly unknown[] => fixture.componentInstance.granted();

  const check = (side: 0 | 1, index: number): void => {
    rowBoxes(side)[index].click();
    fixture.detectChanges();
  };

  const search = (side: 0 | 1, query: string): void => {
    const input = panes()[side].querySelector<HTMLInputElement>('.wr-transfer__search input')!;
    input.value = query;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  /** A disabled `<button>` swallows `.click()` before Angular's listener sees it. */
  const press = (button: HTMLButtonElement): void => {
    button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('splits the items by the value, leaving everything else on the left', () => {
    expect(rowLabels(0)).toEqual(['Read', 'Write', 'Delete', 'Audit']);
    expect(rowLabels(1)).toEqual([]);
    expect(panes()[1].querySelector('.wr-transfer__empty')).not.toBeNull();

    fixture.componentInstance.granted.set(['write']);
    fixture.detectChanges();
    expect(rowLabels(0)).toEqual(['Read', 'Delete', 'Audit']);
    expect(rowLabels(1)).toEqual(['Write']);
  });

  it('reads the right pane back in the order the user built it', () => {
    // Not `items` order: the sequence someone assembled is the one they expect.
    fixture.componentInstance.granted.set(['delete', 'read']);
    fixture.detectChanges();
    expect(rowLabels(1)).toEqual(['Delete', 'Read']);
  });

  it('stays a pair of plain lists rather than a listbox', () => {
    expect(root().querySelectorAll('[role="listbox"]').length).toBe(0);
    expect(root().querySelectorAll('[role="option"]').length).toBe(0);
    expect(panes()[0].querySelector('ul.wr-transfer__list')).not.toBeNull();
  });

  it('keeps staging out of the value until a move commits it', () => {
    check(0, 0);
    expect(granted()).toEqual([]);
    expect(rowBoxes(0)[0].checked).toBe(true);

    press(toRight());
    expect(granted()).toEqual(['read']);
    // Staging is spent, not remembered.
    expect(rowBoxes(0).every(box => !box.checked)).toBe(true);
    expect(fixture.componentInstance.touched).toBe(1);
  });

  it('moves rows back out again', () => {
    fixture.componentInstance.granted.set(['read', 'write']);
    fixture.detectChanges();
    check(1, 1);
    press(toLeft());
    expect(granted()).toEqual(['read']);
  });

  it('offers no move until something is staged', () => {
    expect(toRight().disabled).toBe(true);
    expect(toLeft().disabled).toBe(true);

    check(0, 0);
    expect(toRight().disabled).toBe(false);
  });

  it('refuses to stage a disabled row', () => {
    // 'Audit' is disabled; clicking through it must not stage it, or a move would
    // commit a row the consumer marked untouchable.
    const audit = rowBoxes(0)[3];
    expect(audit.disabled).toBe(true);
    audit.dispatchEvent(new Event('change', { bubbles: true }));
    fixture.detectChanges();
    expect(toRight().disabled).toBe(true);
  });

  it('stages every enabled row the pane is showing when the header is ticked', () => {
    headBox(0).click();
    fixture.detectChanges();
    // Three enabled rows staged, the disabled one left alone.
    expect(rowBoxes(0).filter(box => box.checked).length).toBe(3);

    press(toRight());
    expect(granted()).toEqual(['read', 'write', 'delete']);
  });

  it('counts only what the filter left visible', () => {
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();
    search(0, 'te');
    expect(rowLabels(0)).toEqual(['Write', 'Delete']);

    check(0, 0);
    expect(panes()[0].querySelector('.wr-transfer__count')!.textContent.trim()).toBe('1 / 2');
  });

  it('commits only the rows the pane showed as checked', () => {
    // Stage under one filter, then change the filter: the rows that scrolled out of
    // view are no longer counted, no longer ticked, and must no longer move. They
    // used to ride along, so a user who saw one row checked watched two leave.
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();

    search(0, 'read');
    check(0, 0);
    search(0, 'write');
    expect(rowLabels(0)).toEqual(['Write']);
    check(0, 0);

    press(toRight());
    expect(granted()).toEqual(['write']);
  });

  it('removes only the rows the right pane showed as checked', () => {
    // The mirror image of the commit rule, and it fails differently: a staged row
    // the filter has hidden is still IN the value, so moving left would take it out
    // along with the visible one.
    fixture.componentInstance.granted.set(['read', 'write', 'delete']);
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();

    search(1, 'read');
    check(1, 0);
    search(1, 'write');
    expect(rowLabels(1)).toEqual(['Write']);
    check(1, 0);

    press(toLeft());
    expect(granted()).toEqual(['read', 'delete']);
  });

  it('leaves rows the filter hides alone when the header box is used', () => {
    // The header acts on what the pane SHOWS. It set the whole staging box, so
    // unticking it under a filter unstaged a hidden row too, and ticking it
    // dropped every hidden one.
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();
    check(0, 0);
    check(0, 2);
    search(0, 'delete');

    headBox(0).click(); // all shown are staged, so this clears them
    fixture.detectChanges();
    search(0, '');
    expect(rowBoxes(0).map(box => box.checked)).toEqual([true, false, false, false]);

    search(0, 'delete');
    headBox(0).click();
    fixture.detectChanges();
    search(0, '');
    expect(rowBoxes(0).map(box => box.checked)).toEqual([true, false, true, false]);
  });

  it('never lands the same value on the right twice', () => {
    // Staging survives an external write to `value`, so the staged row can already
    // be on the right by the time the move happens.
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();

    search(0, 'read');
    check(0, 0);
    fixture.componentInstance.granted.set(['read']);
    fixture.detectChanges();

    search(0, 'write');
    check(0, 0);
    press(toRight());

    expect(granted()).toEqual(['read', 'write']);
  });

  it('unchecks a row whose value is not equal to itself', () => {
    // `WrTransferItem['value']` is documented as compared with SameValueZero, and
    // `NaN !== NaN`, so a plain `!==` filter can never remove it: the row stayed
    // staged while showing itself as unchecked.
    fixture.componentInstance.items.set([{ value: Number.NaN, label: 'Unknown' }]);
    fixture.detectChanges();

    check(0, 0);
    expect(toRight().disabled).toBe(false);
    check(0, 0);
    expect(rowBoxes(0)[0].checked).toBe(false);
    expect(toRight().disabled).toBe(true);
  });

  it('survives the null a classic-forms binding writes on reset', () => {
    // The declared type says `readonly unknown[]`, but `[(ngModel)]` and a reactive
    // `reset()` both write null through the bridge. `wr-checkbox-group` normalises
    // every read for exactly this reason.
    fixture.componentInstance.granted.set(['read']);
    fixture.detectChanges();

    fixture.componentInstance.writeNull();
    expect(() => fixture.detectChanges()).not.toThrow();
    expect(rowLabels(1)).toEqual([]);
    expect(rowLabels(0)).toEqual(['Read', 'Write', 'Delete', 'Audit']);
  });

  it('shows select-all as inert when it has nothing to select', () => {
    // Every visible row disabled: ticking the header staged nothing, but the box
    // still drew itself checked — a one-way `[checked]` is only written back when
    // the expression CHANGES, and it stayed false.
    fixture.componentInstance.items.set([
      { value: 'audit', label: 'Audit', disabled: true },
      { value: 'trace', label: 'Trace', disabled: true },
    ]);
    fixture.detectChanges();

    expect(headBox(0).disabled).toBe(true);
  });

  it('gives select-all a name of its own', () => {
    // The pane heading already names the list; reusing it here leaves a screen
    // reader announcing two different things identically. `wr-table` routes its
    // own `table.selectAll` string for the same control.
    const heading = panes()[0].querySelector('.wr-transfer__title')!.textContent.trim();
    const name = headBox(0).getAttribute('aria-label');

    expect(name).toBeTruthy();
    expect(name).not.toBe(heading);
  });

  it('hangs the RTL arrow mirror on the two icon-only move buttons', () => {
    // `.wr-transfer` is a plain flex row, so the panes swap under `dir="rtl"` —
    // the harness's own `WrTransferSide` says as much — while the move chevrons
    // are inline SVG baked to a physical direction, leaving "move to target"
    // pointing at the pane it moves away from. The stylesheet turns them with
    // `scaleX(-1)`. jsdom has no cascade, so this test CANNOT fail on that rule;
    // what it pins is the hook the rule needs — both buttons icon-only, so the
    // scope catches no text — and that the pane titles stay outside it.
    const moves = [...root().querySelectorAll<HTMLElement>('.wr-transfer__move')];

    expect(moves).toHaveLength(2);
    expect(moves.every(b => b.textContent.trim() === '')).toBe(true);
    // The rule's own selector, and everything it reaches.
    expect(root().querySelectorAll('.wr-transfer__move .wr-icon__svg')).toHaveLength(2);
  });

  it('shuts down completely when disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    expect(root().querySelector('.wr-transfer--disabled')).not.toBeNull();
    expect(toRight().disabled).toBe(true);
    expect(rowBoxes(0).every(box => box.disabled)).toBe(true);
    expect(headBox(0).disabled).toBe(true);
  });
  /**
   * A move empties the pane's staging set, which is what disables the button
   * that was just pressed — so the element holding DOM focus went `disabled` as
   * a RESULT of its own activation and the browser dropped focus to `<body>`,
   * from where the next Tab restarts at the top of the document.
   *
   * Note BOTH buttons are disabled straight after a move — each needs something
   * ticked, and the move cleared the tick on one side and arrived unticked on
   * the other — so the landing has to be a row, not the opposite button.
   */
  it('keeps focus inside the widget after a move', async () => {
    check(0, 0);
    press(toRight());
    await fixture.whenStable();

    expect(document.activeElement).not.toBe(document.body);
    expect(root().contains(document.activeElement)).toBe(true);

    // And back the other way.
    check(1, 0);
    press(toLeft());
    await fixture.whenStable();

    expect(document.activeElement).not.toBe(document.body);
    expect(root().contains(document.activeElement)).toBe(true);
  });
  it('lands on the pane filter when the filter hides every arriving row', async () => {
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();
    search(1, 'zzz');
    check(0, 0);
    press(toRight());
    await fixture.whenStable();

    expect(rowBoxes(1)).toHaveLength(0);
    expect(document.activeElement).toBe(panes()[1].querySelector('.wr-transfer__search input'));
  });

  /**
   * A value with no matching `items` entry lands in NEITHER pane — the left one
   * drops anything already selected, the right one can only render rows it
   * found — and the header counts the rows it shows, so nothing on screen
   * contradicts anything. The value is simply invisible and unremovable, with
   * no sign it is there.
   *
   * Warned rather than rendered, which is how the library treats the same
   * question elsewhere: `wr-select` shows a value outside its option list only
   * under an explicit `freeText`.
   */
  it('says so when a value matches no item', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);

    fixture.componentInstance.granted.set(['read', 'ghost']);
    fixture.detectChanges();

    expect(warn).toHaveBeenCalled();
    expect(String(warn.mock.calls[0][0])).toContain('"ghost"');
    // And the pane still renders only what it can: the warning is the channel,
    // not an invented row.
    expect(rowBoxes(1).length).toBe(1);

    warn.mockRestore();
  });

  it('says it once, not again on every keystroke or tick in the right pane', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    fixture.componentInstance.searchable.set(true);
    fixture.componentInstance.granted.set(['read', 'ghost']);
    fixture.detectChanges();

    for (const query of ['r', 're', 'rea']) search(1, query);
    check(1, 0);

    expect(rowLabels(1)).toEqual(['Read']);
    expect(warn).toHaveBeenCalledTimes(1);

    // A different set of orphans is news again.
    fixture.componentInstance.granted.set(['read', 'ghost', 'phantom']);
    fixture.detectChanges();
    expect(warn).toHaveBeenCalledTimes(2);
    expect(String(warn.mock.calls[1][0])).toContain('"phantom"');

    warn.mockRestore();
  });

  /**
   * The select-all name used to be a template literal — `` `${title} — ${selectAll}` ``
   * — which froze the separator AND the operand order into English. A translator
   * could change each half and not the sentence they make, which is the defect
   * the calendar and event-calendar catalogs were rewritten to remove.
   *
   * Asserted as the whole string, not as two halves: reading the halves back is
   * exactly what would pass while the sentence they compose stayed English.
   */
  it('composes the select-all name in the catalog, unchanged in English', () => {
    const names = [...root().querySelectorAll('.wr-transfer__head input')].map(i => i.getAttribute('aria-label'));

    expect(names).toEqual(['Available — Select all', 'Selected — Select all']);
  });

  it('composes the search name in the catalog, so a locale can reorder it', async () => {
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();
    const names = (): (string | null)[] =>
      [...root().querySelectorAll('.wr-transfer__search input')].map(i => i.getAttribute('aria-label'));
    expect(names()).toEqual(['Available - Search', 'Selected - Search']);

    fixture.destroy();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'xx', availableLocales: ['xx'] }),
        provideWrI18nStaticLoader({ xx: { transfer: { searchAria: '{{search}} in {{title}}' } } }),
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.searchable.set(true);
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(names()).toEqual(['Search in Available', 'Search in Selected']);
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms field takes the user to its
 * control. Without a `focus()` of its own the directive calls `focus()` on the
 * HOST — a `role="group"` with no tab stop — so nothing moved. The landing is
 * the left pane's filter when there is one, otherwise the first row that can be
 * ticked, and never the select-all box ahead of both.
 */
describe('WrTransfer focused by its bound field', () => {
  @Component({
    imports: [FormField, WrTransfer],
    template: `<wr-transfer [items]="items" [searchable]="searchable()" [formField]="f.granted" />`,
  })
  class FocusHost {
    readonly items = ITEMS;
    readonly searchable = signal(false);
    readonly locked = signal(false);
    readonly off = signal(false);
    readonly model = signal<{ granted: string[] }>({ granted: [] });
    readonly f = form(this.model, p => {
      readonly(p.granted, () => this.locked());
      disabled(p.granted, () => this.off());
    });
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FocusHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const pane = (side: 0 | 1): HTMLElement => root().querySelectorAll<HTMLElement>('.wr-transfer__pane')[side];

  const build = (setUp?: (host: FocusHost) => void): void => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FocusHost);
    setUp?.(fixture.componentInstance);
    fixture.detectChanges();
  };

  const focusField = (): void => {
    fixture.componentInstance.f.granted().focusBoundControl();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('focuses the first row of the left pane', () => {
    build();
    focusField();

    expect(document.activeElement).toBe(pane(0).querySelector('.wr-transfer__item input'));
    expect(root().querySelector('wr-transfer')!.contains(document.activeElement)).toBe(true);
  });

  it('focuses the left pane’s filter when the panes are searchable', () => {
    build(h => h.searchable.set(true));
    focusField();

    expect(document.activeElement).toBe(pane(0).querySelector('.wr-transfer__search input'));
  });

  it('skips a row that cannot be ticked', () => {
    // Everything but the disabled row is already on the right, so the left pane
    // has nothing to act on and the first live row is on the other side.
    build(h => h.model.set({ granted: ['read', 'write', 'delete'] }));
    focusField();

    expect(document.activeElement).toBe(pane(1).querySelector('.wr-transfer__item input'));
  });

  it('still lands on a row while read-only, which keeps its tab stop', () => {
    build(h => h.locked.set(true));
    focusField();

    const row = pane(0).querySelector<HTMLInputElement>('.wr-transfer__item input')!;
    expect(row.getAttribute('aria-readonly')).toBe('true');
    expect(document.activeElement).toBe(row);
  });

  it('leaves focus where it was while disabled', () => {
    build(h => {
      h.searchable.set(true);
      h.off.set(true);
    });
    focusField();

    expect(root().querySelector('.wr-transfer__search input')!.hasAttribute('disabled')).toBe(true);
    expect(root().querySelector('wr-transfer')!.contains(document.activeElement)).toBe(false);
  });
});
