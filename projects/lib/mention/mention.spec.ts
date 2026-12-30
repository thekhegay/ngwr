import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, ViewEncapsulation, inject, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrDialog } from 'ngwr/dialog';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrMention } from './mention';
import type { WrMentionCommit, WrMentionItem } from './types';

const PEOPLE: readonly WrMentionItem[] = [
  { id: 'ada', label: 'Ada Lovelace' },
  { id: 'alan', label: 'Alan Turing' },
  { id: 'grace', label: 'Grace Hopper' },
  { id: 'linus', label: 'Linus Torvalds' },
];

const MANY: readonly WrMentionItem[] = Array.from({ length: 20 }, (_, i) => ({
  id: `p${i}`,
  label: `Person ${i}`,
}));

@Component({
  imports: [WrMention],
  template: ` <textarea wrMention [wrMentionItems]="items" [filterWith]="startsWith"></textarea> `,
})
class PrefixHost {
  readonly items = PEOPLE;
  readonly startsWith = (query: string, item: WrMentionItem): boolean =>
    item.label.toLowerCase().startsWith(query.toLowerCase());
}

@Component({
  imports: [WrMention],
  template: `
    <textarea
      wrMention
      [wrMentionItems]="items()"
      [triggers]="triggers()"
      [maxResults]="maxResults()"
      (wrMentionSelected)="committed.set($event)"
    ></textarea>
  `,
})
class Host {
  readonly items = signal(PEOPLE);
  readonly triggers = signal<readonly string[]>(['@']);
  readonly maxResults = signal(8);
  readonly committed = signal<WrMentionCommit | null>(null);
}

/**
 * The ARIA here is a set of deliberate decisions that each look wrong at a
 * glance, and the source spells out why. The host stays a `textbox` and is NOT a
 * combobox — the field holds prose and a mention is one fragment inside it, not
 * the field's value; `role="combobox"` is also disallowed on `<textarea>` and
 * would drop `aria-multiline` for the whole editing session.
 *
 * The sharpest distinction is between the two references. `aria-controls` is
 * allowed to dangle — it names the panel's id even while the panel is closed,
 * because gating it would mean gating `aria-autocomplete` too, and an
 * unresolved `controls` is only a manual-review note to axe.
 * `aria-activedescendant` is NOT allowed to dangle: naming an absent element is
 * an author error, so it has to disappear the moment the panel does.
 */
describe('WrMention', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const field = (): HTMLTextAreaElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('textarea')!;
  const listbox = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="listbox"]');
  const optionLabels = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(o => o.textContent.trim());
  const activeOption = (): HTMLElement | null =>
    document.querySelector<HTMLElement>('[role="option"][aria-selected="true"]');

  /** Type into the field the way a person does — value plus an `input` event. */
  const type = (text: string): void => {
    const el = field();
    el.value = text;
    el.selectionStart = el.selectionEnd = text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    field().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  describe('the field it attaches to', () => {
    it('stays a textbox rather than becoming a combobox', () => {
      // `role="combobox"` on a `<textarea>` is disallowed by ARIA in HTML, and
      // it would also drop `aria-multiline` — a screen reader would stop
      // reporting the field as multi-line for the whole session.
      expect(field().getAttribute('role')).toBeNull();
      expect(field().tagName).toBe('TEXTAREA');
    });

    it('advertises the capability permanently, not only while suggesting', () => {
      // Static on purpose: ARIA says authors should not toggle
      // `aria-autocomplete` to signal that suggestions are showing, and being
      // static is what makes the feature discoverable on focus.
      expect(field().getAttribute('aria-autocomplete')).toBe('list');
      expect(field().getAttribute('aria-haspopup')).toBe('listbox');
    });

    it('names the panel through aria-controls even while it is closed', () => {
      expect(listbox()).toBeNull();
      // Allowed to dangle: gating it would mean gating `aria-autocomplete` too,
      // and an unresolved `controls` is a manual-review note, never a violation.
      expect(field().getAttribute('aria-controls')).toBeTruthy();
    });

    it('never names an absent active option', () => {
      // The other half of the pair, and the strict one: `aria-activedescendant`
      // pointing at an element that does not exist is an author error.
      expect(field().getAttribute('aria-activedescendant')).toBeNull();
    });
  });

  describe('opening', () => {
    it('opens on the trigger character', () => {
      type('hey @');

      expect(listbox()).not.toBeNull();
      expect(optionLabels().length).toBeGreaterThan(0);
    });

    it('stays shut for ordinary prose', () => {
      type('just writing a sentence');

      expect(listbox()).toBeNull();
    });

    it('points aria-activedescendant at a real option once open', () => {
      type('hey @');

      const active = field().getAttribute('aria-activedescendant');
      expect(active).toBeTruthy();
      expect(document.getElementById(active!)).not.toBeNull();
    });

    it('opens nothing on a read-only field, whatever the caret does', () => {
      const el = field();
      el.value = 'hi @bo';
      el.readOnly = true;
      el.setSelectionRange(6, 6);

      el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      el.dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowRight', bubbles: true }));
      fixture.detectChanges();

      expect(listbox()).toBeNull();
      expect(el.value).toBe('hi @bo');
    });

    it('measures the caret once for an input and its keyup, again when the caret moves', () => {
      type('hi @al');
      const rect = vi.spyOn(field(), 'getBoundingClientRect');

      field().dispatchEvent(new KeyboardEvent('keyup', { key: 'l', bubbles: true }));
      expect(rect).not.toHaveBeenCalled();

      field().setSelectionRange(5, 5);
      field().dispatchEvent(new KeyboardEvent('keyup', { key: 'ArrowLeft', bubbles: true }));
      expect(rect).toHaveBeenCalled();
    });

    it('refreshes the open list on a keyup after the items changed', () => {
      type('hi @a');
      expect(optionLabels()).toContain('Ada Lovelace');

      fixture.componentInstance.items.set([{ id: 'ana', label: 'Ana Ng' }]);
      fixture.detectChanges();
      field().dispatchEvent(new KeyboardEvent('keyup', { key: 'Shift', bubbles: true }));
      fixture.detectChanges();

      expect(optionLabels()).toEqual(['Ana Ng']);
    });

    it('honours a custom trigger set', () => {
      fixture.componentInstance.triggers.set(['#']);
      fixture.detectChanges();

      type('hey @');
      expect(listbox()).toBeNull();

      type('hey #');
      expect(listbox()).not.toBeNull();
    });
  });

  describe('filtering', () => {
    it('narrows on the query typed after the trigger, matching anywhere in the label', () => {
      type('hey @al');

      // A SUBSTRING match, not a prefix one — "al" reaches "Alan" and also
      // "TorvALds". That is the friendlier default for names, where people type
      // the part they remember rather than the beginning.
      expect(optionLabels()).toEqual(['Alan Turing', 'Linus Torvalds']);
    });

    it('narrows to one when the query is unambiguous', () => {
      type('hey @grace');

      expect(optionLabels()).toEqual(['Grace Hopper']);
    });

    it('takes a custom filter over the substring default', () => {
      TestBed.resetTestingModule();
      const prefixed = TestBed.createComponent(PrefixHost);
      prefixed.detectChanges();

      const el = (prefixed.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('textarea')!;
      el.value = 'hey @al';
      el.selectionStart = el.selectionEnd = 7;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      prefixed.detectChanges();

      // The same query, a prefix predicate: "TorvALds" no longer qualifies.
      expect([...document.querySelectorAll<HTMLElement>('[role="option"]')].map(o => o.textContent.trim())).toEqual([
        'Alan Turing',
      ]);
      prefixed.destroy();
    });

    it('matches without regard to case', () => {
      type('hey @ADA');

      expect(optionLabels()).toEqual(['Ada Lovelace']);
    });

    it('caps the list at maxResults', () => {
      fixture.componentInstance.items.set(MANY);
      fixture.detectChanges();

      type('hey @Person');

      // Twenty matches, eight shown. The cap is why this panel needs no
      // virtualisation, and dropping it would put an unbounded list into the
      // overlay.
      expect(optionLabels()).toHaveLength(8);
    });

    it('respects a smaller cap', () => {
      fixture.componentInstance.items.set(MANY);
      fixture.componentInstance.maxResults.set(3);
      fixture.detectChanges();

      type('hey @Person');

      expect(optionLabels()).toHaveLength(3);
    });

    it('closes again when nothing matches', () => {
      type('hey @zzzz');

      expect(listbox()).toBeNull();
      expect(field().getAttribute('aria-activedescendant')).toBeNull();
    });
  });

  describe('choosing', () => {
    it('walks the list with the arrows', () => {
      type('hey @');
      const first = activeOption()!.textContent.trim();

      press('ArrowDown');
      expect(activeOption()!.textContent.trim()).not.toBe(first);

      press('ArrowUp');
      expect(activeOption()!.textContent.trim()).toBe(first);
    });

    it('keeps the first option when the panel opens under a pointer that has not moved', () => {
      // The browser fires `mouseenter` for an element that appears under a still
      // pointer, and the panel opens under the caret — where a pointer resting in the
      // field usually is. The option under it took the highlight, and Enter inserted
      // that person instead of the first.
      type('hey @');
      const options = [...document.querySelectorAll<HTMLElement>('[role="option"]')];
      options[3].dispatchEvent(new MouseEvent('mouseenter'));
      options[3].dispatchEvent(new MouseEvent('mouseover', { bubbles: true }));
      fixture.detectChanges();
      expect(activeOption()!.textContent.trim()).toBe('Ada Lovelace');

      // A pointer that moves is pointing.
      options[3].dispatchEvent(new MouseEvent('mousemove', { bubbles: true }));
      fixture.detectChanges();
      expect(activeOption()!.textContent.trim()).toBe('Linus Torvalds');
    });

    it('commits on Enter and reports the trigger and query with the item', () => {
      type('hey @al');
      press('Enter');

      const commit = fixture.componentInstance.committed();
      // All three: the host needs the trigger to know WHICH kind of mention it
      // was, and the query to know how much text to replace.
      expect(commit?.item.label).toBe('Alan Turing');
      expect(commit?.trigger).toBe('@');
      expect(commit?.query).toBe('al');
    });

    it('inserts the mention into the field text', () => {
      type('hey @al');
      press('Enter');

      expect(field().value).toContain('Alan Turing');
      expect(field().value.startsWith('hey ')).toBe(true);
    });

    it('closes after committing', () => {
      type('hey @al');
      press('Enter');

      expect(listbox()).toBeNull();
      expect(field().getAttribute('aria-activedescendant')).toBeNull();
    });

    it('closes on Escape without committing', () => {
      type('hey @al');
      press('Escape');

      expect(listbox()).toBeNull();
      expect(fixture.componentInstance.committed()).toBeNull();
    });

    it('leaves Enter to the field when the panel is closed', () => {
      type('just prose');
      const event = press('Enter');

      // A textarea's Enter is a newline. Swallowing it whenever the directive
      // is attached would make the field unable to hold paragraphs.
      expect(event.defaultPrevented).toBe(false);
    });
  });

  /**
   * ⚠️ Half of this one is unobservable here.
   *
   * The panel used to be pinned with `position().global().left(x).top(y)` from
   * the caret's viewport coordinates, which has neither an anchor nor a fallback
   * position — so it was always drawn downward from the caret however little
   * room was left below, and it stayed at those screen coordinates while the
   * page scrolled out from under it. Measured in Chromium at 1280x900 with the
   * field's bottom 60px above the fold: the 192x214 panel opened at y=791.1,
   * 105.1px past the viewport, with the last three options unreachable by
   * pointer (`elementFromPoint` → null) and equally unreachable by keyboard —
   * `aria-activedescendant` walked onto them while nothing scrolled, a WCAG
   * 2.4.11 failure, not merely a pointer one. Three successive scrolls of
   * 40 / 60 / 50px then drifted it by exactly 40 / 60 / 50px.
   *
   * With a flexible strategy against a live virtual origin at the caret, the
   * same open flips above the caret (y=466.3, 131.7px clear of the fold, all six
   * options hit-testable) and those same three scrolls drift it by 0.0px.
   *
   * jsdom lays nothing out — every rect is 0x0, so there is no viewport to
   * overflow and no scrolling to follow. What it CAN show is which strategy owns
   * the panel, which each one stamps on the overlay's host element.
   */
  describe('the panel placement', () => {
    const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-mention-overlay')!;

    it('anchors the panel with a flexible strategy, not a global one', () => {
      type('hey @al');

      expect(listbox()).not.toBeNull();
      expect(pane().parentElement!.classList.contains('cdk-overlay-connected-position-bounding-box')).toBe(true);
      expect(pane().parentElement!.classList.contains('cdk-global-overlay-wrapper')).toBe(false);
    });

    it('keeps that strategy across the keystrokes that re-filter the list', () => {
      // Each keystroke re-enters `open()`. It used to swap in a freshly built
      // global strategy holding the new caret coordinates; the anchor is live
      // now, so the strategy is built once and the pane must not fall back.
      type('hey @a');
      const first = pane();
      type('hey @al');

      expect(pane()).toBe(first);
      expect(pane().parentElement!.classList.contains('cdk-overlay-connected-position-bounding-box')).toBe(true);
    });
  });

  /**
   * jsdom runs no input method. Every event here is hand-built with the flags a
   * real one sets — `isComposing` on the keys an open candidate window owns, and
   * the `compositionstart` / `compositionend` pair around them — and the
   * assertion is that the directive did nothing until the text was real.
   *
   * A faithful test of the guard and no more: nothing below exercises kotoeri or
   * Pinyin, and it should not be read as saying the mention picker has been
   * driven by a real IME.
   */
  describe('IME composition', () => {
    const composeStart = (): void => {
      field().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      fixture.detectChanges();
    };

    const composeEnd = (): void => {
      field().dispatchEvent(new CompositionEvent('compositionend', { bubbles: true }));
      fixture.detectChanges();
    };

    /** Type the way an IME does: the field fills with a half-built reading. */
    const composeType = (text: string): void => {
      const el = field();
      el.value = text;
      el.selectionStart = el.selectionEnd = text.length;
      el.dispatchEvent(new InputEvent('input', { bubbles: true, isComposing: true }));
      fixture.detectChanges();
    };

    const composeKey = (key: string): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, isComposing: true });
      field().dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };

    it('does not open the panel on the half-built text of a conversion', () => {
      composeStart();
      // `Al` here is a reading on its way somewhere else; it happens to match two
      // people, which is the point — the old code opened on it.
      composeType('@Al');
      expect(listbox()).toBeNull();
    });

    it('opens on the text the conversion finally produced', () => {
      composeStart();
      composeType('@Ada');
      expect(listbox()).toBeNull();
      composeEnd();
      expect(optionLabels()).toEqual(['Ada Lovelace']);
    });

    it('closes a panel that was already open when a conversion starts', () => {
      type('@a');
      expect(listbox()).not.toBeNull();
      composeStart();
      expect(listbox(), 'an open panel would take the arrows from the candidate window').toBeNull();
    });

    it('leaves the first keystroke of a conversion to the input method', () => {
      // Chrome fires the 229 `keydown` BEFORE `compositionstart`, so the panel
      // from the previous word is still open when it arrives — the one moment the
      // keydown guard is load-bearing and `compositionstart` has not helped yet.
      type('@a');
      const first = activeOption()?.textContent?.trim();

      for (const key of ['ArrowDown', 'Escape']) {
        expect(composeKey(key).defaultPrevented, `${key} was taken from the IME`).toBe(false);
      }
      expect(listbox(), 'Escape closed the panel instead of cancelling the reading').not.toBeNull();
      expect(activeOption()?.textContent?.trim(), 'ArrowDown moved the panel, not the candidates').toBe(first);

      expect(composeKey('Enter').defaultPrevented).toBe(false);
      expect(fixture.componentInstance.committed(), 'a candidate Enter inserted a mention').toBeNull();
    });

    it("recognises Safari's committing keystroke, which carries only keyCode 229", () => {
      type('@a');
      // Safari fires `compositionend` before this keydown, so the directive's own
      // flag is already false and 229 is the only thing left to read.
      const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true, keyCode: 229 });
      field().dispatchEvent(event);
      fixture.detectChanges();
      expect(event.defaultPrevented).toBe(false);
      expect(fixture.componentInstance.committed()).toBeNull();
    });

    it('commits normally once the composition is over', () => {
      type('@a');
      press('Enter');
      expect(fixture.componentInstance.committed()?.item['id']).toBe('ada');
    });
  });

  describe('a composing Android keyboard', () => {
    beforeEach(() => {
      vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (Linux; Android 14; Pixel 8)');
      fixture.destroy();
      TestBed.resetTestingModule();
      fixture = TestBed.createComponent(Host);
      fixture.detectChanges();
    });

    afterEach(() => vi.restoreAllMocks());

    it('keeps filtering while the word is still composing', () => {
      type('@');
      field().dispatchEvent(new CompositionEvent('compositionstart', { bubbles: true }));
      type('@ala');
      expect(optionLabels()).toEqual(['Alan Turing']);
    });
  });
});

describe('WrMention template reference', () => {
  @Component({
    imports: [WrMention],
    template: `
      <textarea
        wrMention
        [wrMentionItems]="items"
        #ref="wrMention"
        (wrMentionSelected)="committed.set($event)"
      ></textarea>
      <button type="button" (click)="ref.open()">Mention</button>
    `,
  })
  class ExportHost {
    readonly items = PEOPLE;
    readonly committed = signal<WrMentionCommit | null>(null);
    readonly mention = viewChild.required<WrMention>('ref');
  }

  let fixture: ReturnType<typeof TestBed.createComponent<ExportHost>>;

  const field = (): HTMLTextAreaElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('textarea')!;
  const listbox = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="listbox"]');
  const optionLabels = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(o => o.textContent.trim());
  const mention = (): WrMention => fixture.componentInstance.mention();

  const type = (text: string): void => {
    const el = field();
    el.value = text;
    el.selectionStart = el.selectionEnd = text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  const press = (key: string): void => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ExportHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('publishes the instance as `wrMention`', () => {
    expect(mention()).toBeInstanceOf(WrMention);
    expect(mention().isOpen()).toBe(false);
  });

  it('opens the whole list from another control and focuses the field', () => {
    (fixture.nativeElement as HTMLElement).querySelector('button')!.click();
    fixture.detectChanges();

    expect(mention().isOpen()).toBe(true);
    expect(optionLabels()).toEqual(PEOPLE.map(p => p.label));
    // The panel never takes focus: the arrows and Enter are read from the field.
    expect(document.activeElement).toBe(field());
  });

  it('opens filtered by the mention at the caret', () => {
    type('hey @al');
    press('Escape');
    expect(listbox()).toBeNull();

    mention().open();
    fixture.detectChanges();

    expect(optionLabels()).toEqual(['Alan Turing', 'Linus Torvalds']);
  });

  it('filters on what is typed after a programmatic open, and inserts the trigger on a pick', () => {
    type('hey ');
    mention().open();
    fixture.detectChanges();

    // The keyup of whatever key called `open()` lands on the now-focused field,
    // and must not take the panel away again.
    field().dispatchEvent(new KeyboardEvent('keyup', { key: 'm', bubbles: true }));
    fixture.detectChanges();
    expect(mention().isOpen()).toBe(true);

    type('hey gr');
    expect(optionLabels()).toEqual(['Grace Hopper']);

    press('Enter');
    expect(field().value).toBe('hey @Grace Hopper ');
    expect(fixture.componentInstance.committed()).toMatchObject({ trigger: '@', query: 'gr' });
    expect(mention().isOpen()).toBe(false);
  });

  it('survives the deferred close a click elsewhere scheduled', () => {
    vi.useFakeTimers();
    try {
      field().focus();
      field().blur();
      fixture.detectChanges();
      mention().open();
      fixture.detectChanges();
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(mention().isOpen()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('keeps a panel opened by typing after a quick refocus', () => {
    vi.useFakeTimers();
    try {
      field().focus();
      field().blur();
      field().focus();
      type('hey @');
      fixture.detectChanges();
      expect(mention().isOpen()).toBe(true);
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(mention().isOpen()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('cancels both blur closes when the field blurs twice before the first fires', () => {
    vi.useFakeTimers();
    try {
      field().focus();
      field().blur();
      field().focus();
      field().blur();
      field().focus();
      type('hey @');
      fixture.detectChanges();
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(mention().isOpen()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('still closes after a blur when text matching a trigger arrives on the unfocused field', () => {
    vi.useFakeTimers();
    try {
      field().focus();
      field().blur();
      type('hey @');
      fixture.detectChanges();
      expect(mention().isOpen()).toBe(true);
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(mention().isOpen()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('stays shut when nothing matches, when the field cannot take input, and while open', () => {
    type('hey @zzzz');
    mention().open();
    fixture.detectChanges();
    expect(listbox()).toBeNull();

    field().value = '';
    field().disabled = true;
    mention().open();
    fixture.detectChanges();
    expect(mention().isOpen()).toBe(false);

    field().disabled = false;
    field().readOnly = true;
    mention().open();
    fixture.detectChanges();
    expect(mention().isOpen()).toBe(false);

    field().readOnly = false;
    mention().open();
    fixture.detectChanges();
    const panel = listbox();
    mention().open();
    fixture.detectChanges();
    expect(listbox()).toBe(panel);
  });

  it('closes from the reference, and closing again changes nothing', () => {
    mention().open();
    fixture.detectChanges();
    expect(listbox()).not.toBeNull();

    mention().close();
    fixture.detectChanges();
    expect(listbox()).toBeNull();
    expect(mention().isOpen()).toBe(false);
    expect(field().getAttribute('aria-activedescendant')).toBeNull();

    mention().close();
    fixture.detectChanges();
    expect(mention().isOpen()).toBe(false);
  });
});

/** A mention field living inside a dialog — the shape a comment box usually has. */
@Component({
  imports: [WrMention],
  template: `<textarea wrMention [wrMentionItems]="items"></textarea>`,
})
class DialogBody {
  readonly items = PEOPLE;
}

@Component({ template: '' })
class Shell {
  readonly dialog = inject(WrDialog);
}

/**
 * The suggestion panel is the innermost thing Escape can dismiss, and it has to
 * keep the key: a mention field is normally INSIDE something else that closes on
 * Escape, and one press must not close both.
 *
 * CDK's `OverlayKeyboardDispatcher` does not sort this out on its own. It walks
 * the overlay stack newest-first and stops at the first overlay with a
 * `keydownEvents()` subscriber — the mention panel has none, since the key is
 * handled on the field itself — so the press reaches the dialog underneath.
 * `preventDefault()` does not help either: nothing in the library reads
 * `defaultPrevented` before closing.
 */
describe('WrMention inside a dialog', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Shell>>;

  const field = (): HTMLTextAreaElement => document.querySelector<HTMLTextAreaElement>('textarea')!;
  const listbox = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="listbox"]');
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dialog-panel');

  const type = (text: string): void => {
    const el = field();
    el.value = text;
    el.selectionStart = el.selectionEnd = text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  const escape = async (): Promise<void> => {
    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Shell);
    fixture.detectChanges();
    fixture.componentInstance.dialog.open(DialogBody);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('spends the first Escape on its own panel and leaves the dialog up', async () => {
    type('hey @al');
    expect(listbox()).not.toBeNull();

    await escape();

    expect(listbox()).toBeNull();
    expect(panel()).not.toBeNull();
  });

  it('lets the next Escape through to the dialog', async () => {
    type('hey @al');
    await escape();
    await escape();

    expect(panel()).toBeNull();
  });

  it('does not swallow Escape when it has no panel open', async () => {
    type('just prose');
    expect(listbox()).toBeNull();

    await escape();

    expect(panel()).toBeNull();
  });
});

/**
 * The CDK reads the direction ONCE, as a string, when the overlay is created and
 * writes it as the host's `dir` on attach; nothing but `setDirection()` ever
 * touches it again. A mention panel outlives a lot of typing — its ref is
 * created on the first match and kept for the whole session — so an app that
 * flips while it is up leaves a list rendering `ltr` under a mirrored page, with
 * `overlayX: 'start'` still resolving to the caret's left.
 *
 * There is no offset table to rebuild here, by the design noted at
 * `CARET_POSITIONS`: `start` is the logical corner and the CDK mirrors it once
 * the ref knows the direction, which is the whole reason the panel needs no
 * second table. So the rendered evidence is the attribute.
 */
describe('WrMention when the direction flips while the panel is up', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let dir: Directionality;

  const field = (): HTMLTextAreaElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('textarea')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-mention-overlay');
  /** `dir` goes on the host wrapper; `panelClass` lands on the pane inside it. */
  const paneDir = (): string | null => pane()!.parentElement!.getAttribute('dir');

  const type = (text: string): void => {
    const el = field();
    el.value = text;
    el.selectionStart = el.selectionEnd = text.length;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  /** A signal write is state, not an event: it lands on the next change detection. */
  const flipTo = (direction: Direction): void => {
    dir.valueSignal.set(direction);
    TestBed.tick();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    dir = TestBed.inject(Directionality);
  });

  afterEach(() => fixture.destroy());

  it('rewrites the open panel’s `dir`', () => {
    type('@a');
    expect(paneDir()).toBe('ltr');

    flipTo('rtl');

    expect(paneDir()).toBe('rtl');
  });

  it('keeps following across the keystrokes that reuse the same panel', () => {
    type('@a');
    // No new ref: the anchor reads the caret's live offset, so a narrowing query
    // re-places the panel that is already up rather than building another.
    type('@al');

    flipTo('rtl');

    expect(paneDir()).toBe('rtl');
  });

  it('gives a reopened panel a follower of its own', () => {
    type('@a');
    // A keystroke that leaves the mention disposes the ref — and its follower.
    type('just prose');
    expect(pane()).toBeNull();

    type('@a');
    flipTo('rtl');

    expect(paneDir()).toBe('rtl');
  });

  it('leaves nothing following a panel that has been disposed', () => {
    type('@a');
    type('just prose');

    // `setDirection()` writes through the host element `dispose()` nulls, so a
    // follower outliving its panel throws on the next flip — inside change
    // detection, a long way from the field.
    expect(() => flipTo('rtl')).not.toThrow();
  });
});

describe('WrMention inside a shadow root', () => {
  @Component({
    imports: [WrMention],
    encapsulation: ViewEncapsulation.ShadowDom,
    template: `<textarea wrMention [wrMentionItems]="items" #ref="wrMention"></textarea>`,
  })
  class ShadowHost {
    readonly items = PEOPLE;
    readonly mention = viewChild.required<WrMention>('ref');
  }

  it('keeps a panel opened right after a refocus, where the document sees only the host', () => {
    vi.useFakeTimers();
    try {
      const fixture = TestBed.createComponent(ShadowHost);
      fixture.autoDetectChanges();
      const host = fixture.nativeElement as HTMLElement;
      const el = host.shadowRoot!.querySelector<HTMLTextAreaElement>('textarea')!;
      el.focus();
      el.blur();
      el.focus();
      expect(document.activeElement).toBe(host);
      el.value = 'hey @';
      el.selectionStart = el.selectionEnd = el.value.length;
      el.dispatchEvent(new Event('input', { bubbles: true }));
      fixture.detectChanges();
      vi.advanceTimersByTime(200);
      fixture.detectChanges();

      expect(fixture.componentInstance.mention().isOpen()).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
