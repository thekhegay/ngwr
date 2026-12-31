import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';
import { By } from '@angular/platform-browser';

import { Subject } from 'rxjs';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrTree } from './tree';
import type { WrTreeNode, WrTreeSelectionMode, WrTreeSize } from './types';

@Component({
  imports: [WrTree],
  template: `<wr-tree openOn="overlay" [nodes]="[]" />`,
})
class PlaceholderHost {}

@Component({
  imports: [WrTree],
  template: `<wr-tree openOn="overlay" [nodes]="[]" placeholder="Pick a folder" />`,
})
class BoundPlaceholderHost {}

const NODES: readonly WrTreeNode[] = [
  {
    id: 'src',
    label: 'src',
    children: [
      { id: 'app', label: 'app', children: [{ id: 'main.ts', label: 'main.ts' }] },
      { id: 'styles.css', label: 'styles.css' },
    ],
  },
  { id: 'readme', label: 'README.md' },
  { id: 'locked', label: 'node_modules', disabled: true },
];

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      [nodes]="nodes()"
      [(selected)]="picked"
      [(expanded)]="expanded"
      [selectionMode]="selectionMode()"
      [disabled]="disabled()"
    />
  `,
})
class Host {
  readonly nodes = signal(NODES);
  // `[(selected)]` is the inline-native binding and always carries an array;
  // `value` is the form-control one and follows `selectionMode`. Both work in
  // both `openOn` modes — see the block at the bottom of this file.
  readonly picked = signal<readonly string[]>([]);
  readonly expanded = signal<readonly string[]>([]);
  readonly selectionMode = signal<WrTreeSelectionMode>('single');
  readonly disabled = signal(false);
}

@Component({
  imports: [WrTree],
  template: `<wr-tree openOn="overlay" [nodes]="nodes()" [(value)]="picked" placeholder="Pick a file" />`,
})
class OverlayHost {
  readonly nodes = signal(NODES);
  readonly picked = signal<unknown>(undefined);
}

/** The opt-in: the panel takes focus as it opens. */
@Component({
  imports: [WrTree],
  template: `<wr-tree openOn="overlay" [autoFocus]="true" [nodes]="nodes" />`,
})
class AutoFocusOverlayHost {
  readonly nodes = NODES;
}

@Component({
  imports: [WrTree],
  template: `<wr-tree [openOn]="openOn()" [size]="size()" [nodes]="nodes" />`,
})
class SizeHost {
  readonly nodes = NODES;
  readonly openOn = signal<'inline' | 'overlay'>('overlay');
  readonly size = signal<WrTreeSize>('md');
}

/**
 * A tree is ONE tab stop with a roving cursor inside it: the `role="tree"` owns
 * focus and routes the arrows, and each row carries the depth and expanded
 * state a screen reader reads out. Rendered without `aria-level` /
 * `aria-expanded` it becomes a flat list of names with no structure — identical
 * on screen, meaningless to anyone not looking at it.
 *
 * `openOn` defaults to `inline`, so the rows live in the fixture. The overlay
 * shape is a separate block at the bottom, where the panel mounts into the CDK
 * container instead.
 */
describe('WrTree', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const list = (): HTMLElement => root().querySelector<HTMLElement>('[role="tree"]')!;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const labels = (): string[] => rows().map(r => r.textContent.replace(/\s+/g, ' ').trim());
  const picked = (): readonly string[] => fixture.componentInstance.picked();

  const click = (index: number): void => {
    rows()[index].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  /** Expanding is the TOGGLE's job — a click on the row selects instead. */
  const toggle = (index: number): void => {
    rows()[index].querySelector<HTMLButtonElement>('.wr-tree__toggle')!.click();
    fixture.detectChanges();
  };

  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    list().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders a tree of the roots until something is expanded', () => {
    expect(list()).not.toBeNull();
    expect(labels()).toEqual(['src', 'README.md', 'node_modules']);
  });

  it('gives every row its depth, so the structure survives being read aloud', () => {
    expect(rows().map(r => r.getAttribute('aria-level'))).toEqual(['1', '1', '1']);
  });

  it('says which rows can expand, and leaves leaves alone', () => {
    // A parent with no `aria-expanded` announces as a leaf and the user never
    // learns there is anything under it.
    expect(rows()[0].getAttribute('aria-expanded')).toBe('false');
    expect(rows()[1].getAttribute('aria-expanded')).toBeNull();
  });

  it('expands a branch and deepens the level of what appears', () => {
    toggle(0);

    expect(labels()).toEqual(['src', 'app', 'styles.css', 'README.md', 'node_modules']);
    expect(rows()[0].getAttribute('aria-expanded')).toBe('true');
    expect(rows()[1].getAttribute('aria-level')).toBe('2');
  });

  it('collapses it again', () => {
    toggle(0);
    toggle(0);

    expect(labels()).toEqual(['src', 'README.md', 'node_modules']);
  });

  it('selects a leaf and reports it through the two-way binding', () => {
    click(1);

    expect(picked()).toEqual(['readme']);
    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
  });

  it('marks only the selected row', () => {
    click(1);

    expect(rows().filter(r => r.getAttribute('aria-selected') === 'true')).toHaveLength(1);
  });

  it('refuses a disabled node', () => {
    click(2);

    expect(picked()).toEqual([]);
  });

  it('announces multi-select on the tree, and collects ids', () => {
    fixture.componentInstance.selectionMode.set('multi');
    fixture.detectChanges();

    expect(list().getAttribute('aria-multiselectable')).toBe('true');

    click(1);
    expect(picked()).toEqual(['readme']);
  });

  it('selects nothing at all in mode none', () => {
    fixture.componentInstance.selectionMode.set('none');
    fixture.detectChanges();

    click(1);
    expect(picked()).toEqual([]);
  });

  it('takes no selection while disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    click(1);
    expect(picked()).toEqual([]);
  });

  it('keeps the tree to a single tab stop rather than one per row', () => {
    toggle(0); // expand, so there are five rows to count

    // The roving-cursor contract: tabbing through a hundred-node tree must not
    // mean a hundred tab stops.
    const tabbable = rows().filter(r => (r.getAttribute('tabindex') ?? '-1') !== '-1');
    expect(tabbable.length).toBeLessThanOrEqual(1);
  });

  it('leaves keys it does not own to the page', () => {
    expect(press('Tab').defaultPrevented).toBe(false);
  });

  it('follows a selection written from outside', () => {
    fixture.componentInstance.picked.set(['readme']);
    fixture.detectChanges();

    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
  });
});

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      openOn="overlay"
      [nodes]="nodes()"
      [defaultExpandAll]="true"
      [(expanded)]="expanded"
      placeholder="Pick a file"
    />
  `,
})
class ExpandAllHost {
  readonly nodes = signal(NODES);
  readonly expanded = signal<readonly string[]>([]);
}

describe('WrTree row semantics', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const rows = (): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="treeitem"]'),
  ];

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('tells each row where it sits, in the plain shape as well as the virtual one', () => {
    // The rendered list is flat in both shapes — there is no `role="group"` — so the
    // set a row belongs to only exists in these two attributes. They used to be
    // gated behind `virtualScroll`, which made the same tree announce positions
    // with windowing on and nothing with it off.
    // Counted within the SIBLING GROUP, not the flat list — `app` is the 1st of
    // `src`'s 2 children even though it is the 2nd row on screen. That is what
    // ARIA asks for, and it is the whole reason the attributes are needed when
    // the DOM cannot express the nesting.
    const all = rows();
    expect(all.map(r => r.textContent.trim().split('\n')[0])).toHaveLength(5);
    expect(all.map(r => r.getAttribute('aria-posinset'))).toEqual(['1', '1', '2', '2', '3']);
    expect(all.map(r => r.getAttribute('aria-setsize'))).toEqual(['3', '2', '2', '3', '3']);
  });

  it('still reports depth alongside it', () => {
    expect(rows()[0].getAttribute('aria-level')).toBe('1');
    expect(rows()[1].getAttribute('aria-level')).toBe('2');
  });
});

describe('WrTree keyboard cursor', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const rowFor = (label: string): HTMLElement => rows().find(r => r.textContent.includes(label))!;
  const tabbable = (): HTMLElement[] => rows().filter(r => r.getAttribute('tabindex') === '0');
  const toggleIn = (row: HTMLElement): void => {
    row.querySelector<HTMLButtonElement>('.wr-tree__toggle')!.click();
    fixture.detectChanges();
  };
  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    root().querySelector('[role="tree"]')!.dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.expanded.set(['src', 'app']);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('leaves modifier + arrow to the browser', () => {
    const before = tabbable()[0];
    for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      const event = new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true, cancelable: true, ...init });
      root().querySelector('[role="tree"]')!.dispatchEvent(event);
      fixture.detectChanges();

      expect(event.defaultPrevented).toBe(false);
      expect(tabbable()[0]).toBe(before);
    }
  });

  it('keeps exactly one tab stop when the list shrinks under the cursor', () => {
    // The cursor is a raw index that only grew. Collapsing a branch ABOVE it left
    // it past the end of the list, and since the tab stop is handed out by
    // identity, the tree ended up with none at all — no way back in with Tab.
    rowFor('README.md').click();
    fixture.detectChanges();
    expect(tabbable().length).toBe(1);

    toggleIn(rowFor('src'));

    expect(rows().length).toBe(3);
    expect(tabbable().length).toBe(1);
  });

  it('still answers the arrow keys after that', () => {
    // `onKeydown` bails when the row under the cursor does not exist, so a stale
    // index made every key a no-op — silently, since nothing moves either way.
    rowFor('README.md').click();
    fixture.detectChanges();
    toggleIn(rowFor('src'));

    expect(press('ArrowDown').defaultPrevented).toBe(true);
    expect(press('ArrowUp').defaultPrevented).toBe(true);
  });

  it('asks for a visible ring on the row an arrow moves to', async () => {
    const focus = vi.spyOn(rows()[1], 'focus');

    press('ArrowDown');
    await fixture.whenStable();

    expect(focus).toHaveBeenCalledWith({ focusVisible: true });
    expect(document.activeElement).toBe(rows()[1]);
  });

  it('follows a collapsed ancestor rather than whichever row takes its index', async () => {
    // The cursor was a bare index: collapsing `src` with the mouse while it sat
    // on `main.ts` (index 2) handed the tab stop to whatever row index 2 now
    // was, and the next arrow walked from there.
    rowFor('main.ts').click();
    await fixture.whenStable();
    toggleIn(rowFor('src'));

    expect(tabbable().map(r => r.textContent.trim())).toEqual(['src']);
    press('ArrowDown');
    await fixture.whenStable();
    expect(document.activeElement).toBe(rowFor('README.md'));
  });

  it('stays on its row when a branch above it opens', async () => {
    fixture.componentInstance.expanded.set([]);
    fixture.detectChanges();
    rowFor('README.md').click();
    await fixture.whenStable();

    toggleIn(rowFor('src'));

    expect(tabbable().map(r => r.textContent.trim())).toEqual(['README.md']);
  });
});

describe('WrTree keyboard cursor in a deep tree', () => {
  const DEPTH = 12;
  /** A chain `n0 > n1 > … > n11`, each level with a leaf sibling after the branch, then a root leaf. */
  const chain = (level: number): WrTreeNode[] =>
    level === DEPTH
      ? [{ id: 'leaf', label: 'leaf' }]
      : [
          { id: `n${level}`, label: `n${level}`, children: chain(level + 1) },
          { id: `s${level}`, label: `s${level}` },
        ];
  const DEEP: readonly WrTreeNode[] = chain(0);
  const ALL = Array.from({ length: DEPTH }, (_, i) => `n${i}`);

  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const label = (row: HTMLElement): string => row.querySelector('.wr-tree__label')?.textContent.trim() ?? '';
  const rowFor = (text: string): HTMLElement => rows().find(r => label(r) === text)!;
  const cursor = (): string[] =>
    rows()
      .filter(r => r.getAttribute('tabindex') === '0')
      .map(label);
  const expand = (ids: readonly string[]): void => {
    fixture.componentInstance.expanded.set(ids);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.nodes.set(DEEP);
    expand(ALL);
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('climbs to the nearest visible ancestor at each collapse, and comes back down', async () => {
    rowFor('leaf').click();
    await fixture.whenStable();
    expect(cursor()).toEqual(['leaf']);

    // Collapsed in the middle: `n6` is the deepest ancestor still drawn.
    expand(ALL.filter(id => id !== 'n6'));
    expect(cursor()).toEqual(['n6']);

    expand([]);
    expect(cursor()).toEqual(['n0']);

    // The cursor is the node, not the slot: it is back as soon as it is visible.
    expand(ALL);
    expect(cursor()).toEqual(['leaf']);
    expect(rows().indexOf(rowFor('leaf'))).toBe(DEPTH);
  });

  it('finds the row without scanning the list once per ancestor', async () => {
    rowFor('leaf').click();
    await fixture.whenStable();
    // Only scans of the row list count: the framework searches arrays of its own.
    const findIndex = Array.prototype.findIndex;
    let scans = 0;
    vi.spyOn(Array.prototype, 'findIndex').mockImplementation(function (this: unknown[], ...args) {
      if (this.length > 0 && this.every(row => !!row && typeof row === 'object' && 'posinset' in row)) scans += 1;
      return findIndex.apply(this, args);
    });

    expand([]);
    expand(ALL);
    expand(ALL.slice(0, 5));

    expect(cursor()).toEqual(['n5']);
    expect(scans).toBe(0);
  });
});

describe('WrTree names an inline tree', () => {
  @Component({
    imports: [WrTree],
    template: `<wr-tree [nodes]="nodes" ariaLabel="Project files" />`,
  })
  class NamedHost {
    readonly nodes = NODES;
  }

  afterEach(() => TestBed.resetTestingModule());

  it('puts ariaLabel on the role="tree" itself, which needs a name', () => {
    const fixture = TestBed.createComponent(NamedHost);
    fixture.detectChanges();
    const tree = (fixture.nativeElement as HTMLElement).querySelector('[role="tree"]')!;

    expect(tree.getAttribute('aria-label')).toBe('Project files');
    fixture.destroy();
  });

  it('leaves an unnamed tree without an empty name', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const tree = (fixture.nativeElement as HTMLElement).querySelector('[role="tree"]')!;

    expect(tree.hasAttribute('aria-label')).toBe(false);
    fixture.destroy();
  });
});

describe('WrTree with defaultExpandAll', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ExpandAllHost>>;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const rows = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const toggleIn = (row: HTMLElement): void => {
    row.querySelector<HTMLButtonElement>('.wr-tree__toggle')!.click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ExpandAllHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('opens the whole tree on the first open', () => {
    trigger().click();
    fixture.detectChanges();

    expect(fixture.componentInstance.expanded()).toEqual(['src', 'app']);
    expect(rows().length).toBeGreaterThan(3);
  });

  it('can be collapsed all the way back, by hand', () => {
    // The effect read `expanded()` inside its own guard, so it re-ran the moment
    // the last branch closed and expanded everything again: the tree could be
    // collapsed one branch at a time but never fully, and the input's own doc
    // scopes it to "first open".
    trigger().click();
    fixture.detectChanges();

    const branch = (id: string): HTMLElement => rows().find(r => r.textContent.includes(id))!;
    toggleIn(branch('app'));
    expect(fixture.componentInstance.expanded()).toEqual(['src']);

    toggleIn(branch('src'));
    expect(fixture.componentInstance.expanded()).toEqual([]);
  });

  it('does not re-inflate a collapse the host writes', () => {
    trigger().click();
    fixture.detectChanges();

    fixture.componentInstance.expanded.set([]);
    fixture.detectChanges();

    expect(fixture.componentInstance.expanded()).toEqual([]);
  });

  it('expands again the next time it opens', () => {
    trigger().click();
    fixture.detectChanges();
    fixture.componentInstance.expanded.set([]);
    fixture.detectChanges();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
    trigger().click();
    fixture.detectChanges();

    expect(fixture.componentInstance.expanded()).toEqual(['src', 'app']);
  });
});

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      [nodes]="nodes()"
      [(expanded)]="expanded"
      [virtualScroll]="virtual()"
      [rowHeight]="32"
      [viewportHeight]="200"
    />
  `,
})
class DirHost {
  readonly nodes = signal(NODES);
  readonly expanded = signal<readonly string[]>([]);
  readonly virtual = signal(false);
}

/**
 * Reading direction and the expand / collapse arrows.
 *
 * The APG gives ArrowRight the job of opening a branch because the arrows follow
 * the INDENT, and the indent grows rightward. Under `dir="rtl"` it grows the
 * other way, so the pair swaps — and until it did, an RTL user could not open a
 * tree at all: ArrowRight only ever closed something already closed, silently.
 *
 * Every case below is a pair pressing the SAME key in both directions and
 * expecting opposite outcomes. Asserting only the RTL half cannot tell "mirrors
 * correctly" from "always opens on ArrowLeft".
 */
describe('WrTree arrow keys follow the reading direction', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<DirHost>>;

  const mount = (direction: Direction, virtual = false): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        // `Directionality` reads the document once at construction, so a fake is
        // the honest way to put the component in an RTL page.
        { provide: Directionality, useValue: { value: direction, change: new Subject<Direction>() } },
      ],
    });
    fixture = TestBed.createComponent(DirHost);
    fixture.componentInstance.virtual.set(virtual);
    fixture.detectChanges();
  };

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const list = (): HTMLElement => root().querySelector<HTMLElement>('[role="tree"]')!;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="treeitem"]')];
  const labels = (): string[] => rows().map(r => r.textContent.replace(/\s+/g, ' ').trim());
  const expanded = (): readonly string[] => fixture.componentInstance.expanded();
  const press = (key: string): void => {
    list().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  /** Label of the row the cursor is on, whichever pattern is carrying it. */
  const cursorLabel = (): string | null => {
    const active = list().getAttribute('aria-activedescendant');
    const row = active
      ? rows().find(r => r.getAttribute('id') === active)
      : rows().find(r => r.getAttribute('tabindex') === '0');
    return row ? row.textContent.replace(/\s+/g, ' ').trim() : null;
  };

  afterEach(() => fixture.destroy());

  it('asks for a visible ring on the windowed list an arrow moves the cursor in', () => {
    mount('ltr', true);
    const focus = vi.spyOn(list(), 'focus');

    press('ArrowDown');

    expect(focus).toHaveBeenCalledWith({ focusVisible: true });
    expect(document.activeElement).toBe(list());
  });

  it('opens the branch under the cursor on ArrowRight in LTR', () => {
    mount('ltr');

    press('ArrowRight');

    expect(expanded()).toEqual(['src']);
  });

  it('leaves it shut on ArrowRight in RTL — there that is the CLOSING key', () => {
    mount('rtl');

    press('ArrowRight');

    expect(expanded()).toEqual([]);
  });

  it('opens the branch under the cursor on ArrowLeft in RTL', () => {
    mount('rtl');

    press('ArrowLeft');

    expect(expanded()).toEqual(['src']);
  });

  it('leaves it shut on ArrowLeft in LTR', () => {
    mount('ltr');

    press('ArrowLeft');

    expect(expanded()).toEqual([]);
  });

  it('closes an open branch on ArrowLeft in LTR', () => {
    mount('ltr');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();

    press('ArrowLeft');

    expect(expanded()).toEqual([]);
  });

  it('closes an open branch on ArrowRight in RTL', () => {
    mount('rtl');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();

    press('ArrowRight');

    expect(expanded()).toEqual([]);
  });

  it('steps INTO an already-open branch with the opening key, in each direction', () => {
    // The APG's second job for the opening key: on an open branch it moves the
    // cursor to the first child rather than toggling anything.
    mount('ltr');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();
    press('ArrowRight');
    expect(cursorLabel()).toBe('app');
    expect(expanded()).toEqual(['src']);

    mount('rtl');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();
    press('ArrowLeft');
    expect(cursorLabel()).toBe('app');
    expect(expanded()).toEqual(['src']);
  });

  it('steps OUT to the parent with the closing key, in each direction', () => {
    mount('ltr');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();
    press('ArrowDown'); // onto `app`, a closed branch at depth 1
    press('ArrowLeft'); // closed already, so this walks out instead
    expect(cursorLabel()).toBe('src');

    mount('rtl');
    fixture.componentInstance.expanded.set(['src']);
    fixture.detectChanges();
    press('ArrowDown');
    press('ArrowRight');
    expect(cursorLabel()).toBe('src');
  });

  it('keeps Up / Down on the block axis — `dir` governs the inline one', () => {
    mount('ltr');
    press('ArrowDown');
    expect(cursorLabel()).toBe('README.md');

    mount('rtl');
    press('ArrowDown');
    expect(cursorLabel()).toBe('README.md');
  });

  it('keeps Home / End semantic — first and last, not leftmost and rightmost', () => {
    mount('rtl');

    press('End');
    expect(cursorLabel()).toBe('node_modules');
    press('Home');
    expect(cursorLabel()).toBe('src');
  });

  describe('with the list windowed', () => {
    it('mirrors on the aria-activedescendant path too, not only the rendered one', () => {
      // Same handler, but the cursor lives in `aria-activedescendant` instead of a
      // roving tabindex — worth pinning, because a fix applied to only one of the
      // two shapes looks complete from the outside.
      mount('rtl', true);
      expect(list().getAttribute('aria-activedescendant')).toBeTruthy();

      press('ArrowLeft');
      expect(expanded()).toEqual(['src']);
      expect(labels()).toContain('app');

      press('ArrowLeft');
      expect(cursorLabel()).toBe('app');
    });

    it('mirrors the other way in LTR, on the same path', () => {
      mount('ltr', true);
      expect(list().getAttribute('aria-activedescendant')).toBeTruthy();

      press('ArrowLeft');
      expect(expanded()).toEqual([]);

      press('ArrowRight');
      expect(expanded()).toEqual(['src']);
      expect(labels()).toContain('app');

      press('ArrowRight');
      expect(cursorLabel()).toBe('app');
    });
  });
});

describe('WrTree in overlay mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<OverlayHost>>;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const list = (): HTMLElement | null => document.querySelector<HTMLElement>('[role="tree"]');

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(OverlayHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('presents a combobox that promises a tree, and opens one', () => {
    expect(trigger().getAttribute('aria-haspopup')).toBe('tree');
    expect(trigger().getAttribute('aria-expanded')).toBe('false');
    expect(list()).toBeNull();

    trigger().click();
    fixture.detectChanges();

    expect(trigger().getAttribute('aria-expanded')).toBe('true');
    expect(list()).not.toBeNull();
  });

  it('points the trigger at the panel it opened', () => {
    trigger().click();
    fixture.detectChanges();

    const controls = trigger().getAttribute('aria-controls');
    expect(controls).toBeTruthy();
    expect(document.getElementById(controls!)).not.toBeNull();
  });

  it('closes on Escape', () => {
    trigger().click();
    fixture.detectChanges();

    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(list()).toBeNull();
  });

  /**
   * The keydown handler lives on the `<ul>` inside the portal, and the trigger
   * has none of its own — so an open panel with focus still on the trigger is
   * mouse-only. Only the VIRTUAL shape ever moved focus, which is why this went
   * unnoticed: the default overlay tree is not windowed.
   *
   * Note what these must NOT do: sending the keys to the list directly, the way
   * `WrTreeHarness.press()` does, answers identically for a working component
   * and a broken one. Every case here starts from `document.activeElement`.
   */
  describe('keyboard, once the panel is open', () => {
    const labels = (): string[] =>
      [...document.querySelectorAll<HTMLElement>('.wr-tree__label')].map(el => (el.textContent ?? '').trim());

    const openOnly = async (): Promise<void> => {
      trigger().focus();
      trigger().click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };
    const pressTrigger = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
      const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
      trigger().dispatchEvent(event);
      fixture.detectChanges();
      return event;
    };
    /** Open, then ArrowDown on the trigger: focus is on the cursor row. */
    const open = async (): Promise<void> => {
      await openOnly();
      pressTrigger('ArrowDown');
    };

    const pressActive = async (key: string): Promise<void> => {
      document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };

    it('asks for a visible ring on the row the trigger arrow walks into', async () => {
      await openOnly();
      const row = document.querySelector<HTMLElement>('[data-tree-index="0"]')!;
      const focus = vi.spyOn(row, 'focus');

      pressTrigger('ArrowDown');

      expect(focus).toHaveBeenCalledWith({ focusVisible: true });
      expect(document.activeElement).toBe(row);
    });

    it('leaves focus on the trigger when a click or a key opens the panel', async () => {
      await openOnly();
      expect(list()).not.toBeNull();
      expect(document.activeElement).toBe(trigger());

      pressTrigger('Escape');
      await fixture.whenStable();
      expect(list()).toBeNull();
      expect(document.activeElement).toBe(trigger());

      for (const key of ['ArrowDown', 'ArrowUp']) {
        pressTrigger(key);
        await fixture.whenStable();
        fixture.detectChanges();
        expect(list(), key).not.toBeNull();
        expect(document.activeElement, key).toBe(trigger());
        pressTrigger('Escape');
        await fixture.whenStable();
      }
    });

    it('moves to the roving row on ArrowDown, ArrowUp or Tab from the trigger', async () => {
      for (const key of ['ArrowDown', 'ArrowUp', 'Tab']) {
        await openOnly();
        const event = pressTrigger(key);
        await fixture.whenStable();

        expect(event.defaultPrevented, key).toBe(true);
        expect(list(), key).not.toBeNull();
        expect(document.activeElement, key).toBe(document.querySelector<HTMLElement>('[data-tree-index="0"]'));

        await pressActive('Escape');
        expect(document.activeElement, key).toBe(trigger());
      }
    });

    it('closes on Shift+Tab from the trigger and lets the browser move on', async () => {
      await openOnly();
      const event = pressTrigger('Tab', { shiftKey: true });
      await fixture.whenStable();

      expect(event.defaultPrevented).toBe(false);
      expect(list()).toBeNull();
      expect(document.activeElement).toBe(trigger());
    });

    it('jumps to a row by a letter typed on the trigger', async () => {
      await openOnly();
      expect(pressTrigger('r').defaultPrevented).toBe(true);
      await fixture.whenStable();

      expect((document.activeElement?.textContent ?? '').trim()).toBe('README.md');
    });

    it('focuses the roving row as the panel opens under autoFocus', async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(AutoFocusOverlayHost) as unknown as typeof fixture;
      fixture.detectChanges();
      await openOnly();

      expect(document.activeElement).toBe(document.querySelector<HTMLElement>('[data-tree-index="0"]'));
    });

    it('asks for the focus ring when autoFocus follows a keyboard open, not a pointer one', async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(AutoFocusOverlayHost) as unknown as typeof fixture;
      fixture.detectChanges();
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      const row = (): HTMLElement => document.querySelector<HTMLElement>('[data-tree-index="0"]')!;
      const rowCall = (): unknown[] | undefined => focus.mock.calls[focus.mock.contexts.lastIndexOf(row())];

      trigger().focus();
      pressTrigger('ArrowDown');
      await fixture.whenStable();
      fixture.detectChanges();
      expect(document.activeElement).toBe(row());
      expect(rowCall()).toEqual([{ focusVisible: true }]);

      const pointerClick = async (): Promise<void> => {
        trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
      };
      await pointerClick();
      expect(row()).toBeNull();
      await pointerClick();
      expect(document.activeElement).toBe(row());
      expect(rowCall()).toEqual([undefined]);
      focus.mockRestore();
    });

    it('asks for no ring when a keyboard close is followed by a script open', async () => {
      fixture.destroy();
      fixture = TestBed.createComponent(AutoFocusOverlayHost) as unknown as typeof fixture;
      fixture.detectChanges();
      const focus = vi.spyOn(HTMLElement.prototype, 'focus');
      const row = (): HTMLElement => document.querySelector<HTMLElement>('[data-tree-index="0"]')!;
      const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
      };

      trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 }));
      await settle();
      trigger().dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 0 }));
      await settle();
      expect(row()).toBeNull();

      (fixture.debugElement.query(By.directive(WrTree)).componentInstance as WrTree).open();
      await settle();
      expect(document.activeElement).toBe(row());
      expect(focus.mock.calls[focus.mock.contexts.lastIndexOf(row())]).toEqual([undefined]);
      focus.mockRestore();
    });

    it('expands a branch from the keyboard', async () => {
      await open();
      expect(labels()).not.toContain('app');

      await pressActive('ArrowRight');

      expect(labels()).toContain('app');
    });

    it('picks a node with Enter, which commits the value and closes the panel', async () => {
      await open();

      await pressActive('ArrowDown');
      await pressActive('Enter');

      expect(fixture.componentInstance.picked()).toBe('readme');
      expect(list()).toBeNull();
    });

    it('closes on Tab and lets focus carry on from the trigger', async () => {
      // The pane sits at the end of <body>: a Tab from a row left the document
      // and the panel stayed open over a combobox nobody was on.
      await open();
      const tab = new KeyboardEvent('keydown', { key: 'Tab', bubbles: true, cancelable: true });
      document.activeElement!.dispatchEvent(tab);

      // Synchronous, so the browser's own Tab runs from the trigger; and not
      // prevented, so it does run.
      expect(document.activeElement).toBe(trigger());
      expect(tab.defaultPrevented).toBe(false);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(list()).toBeNull();
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
    });

    it('opens from the closed trigger on ArrowDown, ArrowUp and Alt + ArrowDown', async () => {
      for (const init of [{ key: 'ArrowDown' }, { key: 'ArrowUp' }, { key: 'ArrowDown', altKey: true }]) {
        trigger().focus();
        const event = new KeyboardEvent('keydown', { ...init, bubbles: true, cancelable: true });
        trigger().dispatchEvent(event);
        fixture.detectChanges();
        await fixture.whenStable();

        expect(event.defaultPrevented).toBe(true);
        expect(trigger().getAttribute('aria-expanded')).toBe('true');
        expect(list()).not.toBeNull();

        document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
        fixture.detectChanges();
        await fixture.whenStable();
      }
    });

    it('gives focus back to the trigger when the panel closes', async () => {
      await open();

      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      fixture.detectChanges();
      await fixture.whenStable();

      expect(document.activeElement).toBe(trigger());
    });
  });
});

/**
 * `wr-select` has always fallen through an unset placeholder to the catalog;
 * `wr-tree` rendered `placeholder()` raw, so `tree.placeholder` shipped in both
 * catalogs and reached nothing — an overlay trigger with no selection rendered
 * an empty span where the select next to it read "Select…".
 */
describe('WrTree placeholder', () => {
  afterEach(() => TestBed.resetTestingModule());

  const mount = async (providers: unknown[]): Promise<HTMLElement> => {
    TestBed.configureTestingModule({ providers: providers as never[] });
    const fixture = TestBed.createComponent(PlaceholderHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture.nativeElement as HTMLElement;
  };

  it('falls through to the catalog when none is bound', async () => {
    const el = await mount([
      provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
      provideWrI18nStaticLoader({ ru: wrRu }),
    ]);

    const placeholder = el.querySelector('.wr-tree__placeholder')?.textContent?.trim() ?? '';
    expect(placeholder, 'the trigger rendered nothing at all').not.toBe('');
    expect(/\p{Script=Cyrillic}/u.test(placeholder), `"${placeholder}" is still English`).toBe(true);
  });

  it('renders nothing extra when there is no catalog either', async () => {
    // The English fallback is deliberately empty: a bare `wr-tree` should not
    // invent a placeholder nobody asked for.
    const el = await mount([]);
    expect(el.querySelector('.wr-tree__placeholder')?.textContent?.trim()).toBe('');
  });

  it('lets a bound placeholder win', async () => {
    const el = await mount([
      provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
      provideWrI18nStaticLoader({ ru: wrRu }),
    ]);
    const host = TestBed.createComponent(BoundPlaceholderHost);
    host.detectChanges();
    await host.whenStable();
    host.detectChanges();

    expect(el).toBeTruthy();
    expect((host.nativeElement as HTMLElement).querySelector('.wr-tree__placeholder')?.textContent?.trim()).toBe(
      'Pick a folder'
    );
  });
});

/**
 * An inline virtualized tree wires its scroll listener and its `ResizeObserver`
 * from inside a `queueMicrotask`, so the effect's `onCleanup` can run BEFORE the
 * callback it is meant to clean up after. Destroyed in the task that created it
 * — an `@if` that flips on and off inside one tick, or a list replaced before it
 * paints — the cleanup tears down nothing, and the continuation then observes a
 * list Angular has already detached.
 */
describe('WrTree teardown while windowed', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('leaves no observer watching when it is destroyed in the task that created it', async () => {
    /** Observers currently connected — `observe()` minus `disconnect()`. */
    let live = 0;
    class StubObserver {
      private connected = false;
      observe(): void {
        this.connected = true;
        live++;
      }
      disconnect(): void {
        if (this.connected) live--;
        this.connected = false;
      }
    }
    vi.stubGlobal('ResizeObserver', StubObserver);

    const fixture = TestBed.createComponent(DirHost);
    fixture.componentInstance.virtual.set(true);
    fixture.detectChanges();
    fixture.destroy();
    await Promise.resolve();

    expect(live, 'one observer leaked per mount destroyed before its first render').toBe(0);
  });
});

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      openOn="overlay"
      selectionMode="multi"
      [nodes]="nodes"
      [maxTagCount]="1"
      [selected]="['a', 'b', 'c']"
      placeholder="Pick"
    />
  `,
})
class OverflowHost {
  readonly nodes: readonly WrTreeNode[] = [
    { id: 'a', label: 'Draft' },
    { id: 'b', label: 'Sent' },
    { id: 'c', label: 'Spam' },
  ];
}

/**
 * The overflow chip, which `wr-select` had in the catalog and this component
 * did not.
 *
 * `+{{ extra }} more` was a template literal here while the identical chip on
 * `wr-select` read `select.more` — so the same string was translatable in one
 * component and not in its neighbour, and a Russian tree rendered
 * `["Черновик", "+2 more"]`. The two now share a shape as well as a string.
 */
describe('WrTree — the overflow chip is localizable', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<OverflowHost>>;

  const more = (): string =>
    (fixture.nativeElement as HTMLElement).querySelector('.wr-tree__chip--more')!.textContent.trim();

  const mount = (providers: unknown[]): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: providers as never });
    fixture = TestBed.createComponent(OverflowHost);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('keeps the English text when nothing is configured', () => {
    mount([]);

    expect(more()).toBe('+2 more');
  });

  it('reads tree.more from the catalog, count and all', async () => {
    mount([provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }), provideWrI18nStaticLoader({ ru: wrRu })]);
    // The static loader resolves through a promise even for an in-memory catalog.
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();

    expect(more()).toBe('ещё 2');
  });
});

/**
 * `value` is what a bound field reads, and for a while an inline tree only ever
 * read it. The `value` -> `selected` effect was ungated, the `selected` ->
 * `value` write was behind `isOverlay()`, and the asymmetry is the whole defect:
 * `[formField]` on an inline `<wr-tree>` compiled, accepted `setValue`, moved
 * `aria-selected` when the user clicked — and reported nothing back, for the
 * life of the form. Nothing is visibly broken in that state, which is why it
 * survived; a binding that refuses outright would have been found in a minute.
 */
describe('WrTree reports an inline pick to a bound field', () => {
  @Component({
    imports: [WrTree],
    template: ` <wr-tree [nodes]="nodes()" [selectionMode]="selectionMode()" [(value)]="picked" /> `,
  })
  class ValueHost {
    readonly nodes = signal(NODES);
    readonly selectionMode = signal<WrTreeSelectionMode>('single');
    readonly picked = signal<unknown>(undefined);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<ValueHost>>;

  const rows = (): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="treeitem"]'),
  ];

  /** `additive` is Ctrl / Meta — a PLAIN click replaces, even in multi mode. */
  const click = (index: number, additive = false): void => {
    rows()[index].dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: additive }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ValueHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('writes the picked id — single mode carries the bare id, not an array', () => {
    click(1);
    expect(fixture.componentInstance.picked()).toBe('readme');
  });

  it('writes an array in multi mode, and keeps writing as the set grows', () => {
    fixture.componentInstance.selectionMode.set('multi');
    fixture.detectChanges();

    click(1);
    expect(fixture.componentInstance.picked()).toEqual(['readme']);

    click(0, true);
    expect(fixture.componentInstance.picked()).toEqual(['readme', 'src']);
  });

  it('still accepts a write from the host, and does not echo it back as a pick', () => {
    fixture.componentInstance.picked.set('readme');
    fixture.detectChanges();

    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
    expect(fixture.componentInstance.picked()).toBe('readme');
  });

  it('marks the field touched on the same pick, so validation can run', () => {
    const touched: number[] = [];
    const tree = fixture.debugElement.query(dl => dl.componentInstance instanceof WrTree);
    (tree.componentInstance as WrTree).touch.subscribe(() => touched.push(1));

    click(1);
    expect(touched).toHaveLength(1);
  });
  /**
   * `onBlur` belongs to the OVERLAY trigger, which only renders under
   * `openOn="overlay"` — so an inline tree emitted `touch` on selection and
   * nowhere else. Focusing it and walking away without choosing anything left
   * the control neither touched nor dirty, which is the state a
   * `<wr-form-field>` waits for before it shows anything: a `required` tree the
   * user considered and skipped stayed silent while the form was invalid.
   */
  it('marks the field touched when focus LEAVES without a pick', () => {
    const touched: number[] = [];
    const tree = fixture.debugElement.query(dl => dl.componentInstance instanceof WrTree);
    (tree.componentInstance as WrTree).touch.subscribe(() => touched.push(1));

    // Moving between rows is not leaving.
    rows()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: rows()[1] }));
    fixture.detectChanges();
    expect(touched).toHaveLength(0);

    rows()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: document.body }));
    fixture.detectChanges();
    expect(touched).toHaveLength(1);
  });
});

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      openOn="overlay"
      [selectionMode]="mode()"
      [nodes]="nodes"
      [(selected)]="selected"
      [clearable]="clearable()"
      [readonly]="readonly()"
      placeholder="Pick"
    />
  `,
})
class KeyboardClearHost {
  readonly nodes: readonly WrTreeNode[] = [
    { id: 'a', label: 'Draft' },
    { id: 'b', label: 'Sent' },
    { id: 'c', label: 'Spam' },
  ];
  readonly mode = signal<WrTreeSelectionMode>('single');
  readonly selected = signal<readonly string[]>([]);
  readonly clearable = signal(true);
  readonly readonly = signal(false);
}

/**
 * The overlay trigger's keyboard route to the two controls inside it.
 *
 * Both the clear × and every chip's remove × are `tabindex="-1"` spans inside
 * the `<button role="combobox">`, and each carried `(keydown.enter)` /
 * `(keydown.space)` bindings that could never fire — a keydown goes to the
 * focused element, and those spans cannot be focused. The trigger itself had no
 * key handler at all. In SINGLE mode that made clearing pointer-only — a WCAG
 * 2.1.1 failure, since Enter on the selected row re-selects it. In MULTI mode it
 * did not: Ctrl/Cmd+Enter on a row in the panel already toggled it off, so the
 * multi branch here is parity with `wr-select`, whose key and split these are.
 */
describe('WrTree overlay trigger — clearing from the keyboard', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<KeyboardClearHost>>;
  const host = (): KeyboardClearHost => fixture.componentInstance;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-tree__trigger')!;
  const backspace = (): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: 'Backspace', bubbles: true, cancelable: true });
    trigger().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  const set = (
    patch: Partial<{ mode: WrTreeSelectionMode; selected: string[]; clearable: boolean; readonly: boolean }>
  ): void => {
    if (patch.mode) host().mode.set(patch.mode);
    if (patch.selected) host().selected.set(patch.selected);
    if (patch.clearable !== undefined) host().clearable.set(patch.clearable);
    if (patch.readonly !== undefined) host().readonly.set(patch.readonly);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(KeyboardClearHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('clears a single selection — Backspace on the closed trigger is the ×', () => {
    set({ selected: ['b'] });
    expect(trigger().querySelector('.wr-tree__clear')).not.toBeNull();

    const event = backspace();

    expect(event.defaultPrevented).toBe(true);
    expect(host().selected()).toEqual([]);
  });

  it('offers no keyboard twin of a × the consumer turned off', () => {
    set({ selected: ['b'], clearable: false });

    const event = backspace();

    expect(event.defaultPrevented).toBe(false);
    expect(host().selected()).toEqual(['b']);
  });

  it('drops the last chip in multi mode, one per press', () => {
    set({ mode: 'multi', selected: ['a', 'b', 'c'] });

    backspace();
    expect(host().selected()).toEqual(['a', 'b']);
    backspace();
    expect(host().selected()).toEqual(['a']);
  });

  it('drops a chip even with clearable off — chip removal is its own control', () => {
    // `clearable` governs the clear-ALL ×. Each chip's own × is rendered
    // regardless, so its keyboard twin is too — `wr-select` draws the same line.
    set({ mode: 'multi', selected: ['a', 'b'], clearable: false });

    backspace();

    expect(host().selected()).toEqual(['a']);
  });

  it('changes nothing while read-only, and claims no key with nothing selected', () => {
    set({ selected: ['b'], readonly: true });
    backspace();
    expect(host().selected()).toEqual(['b']);

    set({ readonly: false, selected: [] });
    expect(backspace().defaultPrevented).toBe(false);
  });
});

/**
 * A flip of the reading direction while the overlay tree is OPEN.
 *
 * The CDK reads the direction once, as a string, when an overlay is created and
 * writes it as the host's `dir` on attach; `updatePosition()` never touches it
 * again. This component makes the split visible from both sides: the arrow-key
 * mapping above reads `Directionality` LIVE, so a panel left behind on the old
 * direction took ArrowLeft as "open" while still drawing its indent rightward.
 *
 * Both halves are asserted, because only one of them is visible in the markup:
 * the `dir` attribute is what every logical CSS rule inside the pane reads, and
 * the anchored edge is what says the CDK re-resolved the position rather than
 * merely relabelling the box.
 */
describe('WrTree in overlay mode follows a direction flip while open', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<OverlayHost>>;

  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="combobox"]')!;
  const pane = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-tree-overlay');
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
    fixture = TestBed.createComponent(OverlayHost);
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
 * The overlay trigger's width floor gives way to the layout.
 * `--wr-tree-trigger-min-width` used to be a `min-width` on the TRIGGER, which no
 * width on the host could beat: `<wr-tree openOn="overlay" style="width: 6rem">`
 * drew a 192px trigger inside a 96px host, and one in a narrow grid cell or flex
 * row overhung it. The floor is now a zero-height spacer in a one-column grid on
 * the combobox host — the shape `wr-select` uses — and the INLINE tree, which
 * has no trigger, is left alone.
 *
 * jsdom has no layout, so nothing here can measure a width. What a spec CAN
 * hold is the rendered DOM the geometry rests on: the trigger is the combobox
 * host's only element, so the spacer is the column's only other item. The
 * widths were measured in a real browser.
 */
describe('WrTree overlay panel width', () => {
  const open = (virtual: boolean, nodes: typeof NODES = NODES): { pane: HTMLElement; done: () => void } => {
    @Component({
      imports: [WrTree],
      template: `<wr-tree openOn="overlay" [nodes]="nodes" [virtualScroll]="virtual" />`,
    })
    class WidthHost {
      readonly nodes = nodes;
      readonly virtual = virtual;
    }
    const fixture = TestBed.createComponent(WidthHost);
    fixture.detectChanges();
    const host = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-tree')!;
    // jsdom lays nothing out: hand the trigger a width to pass on.
    host.getBoundingClientRect = () => ({ width: 120 }) as DOMRect;
    host.querySelector<HTMLElement>('[role="combobox"]')!.click();
    fixture.detectChanges();
    return { pane: document.querySelector<HTMLElement>('.wr-tree-overlay')!, done: () => fixture.destroy() };
  };

  it('is at least as wide as the trigger and may grow past it', () => {
    const { pane, done } = open(false);
    expect(pane.style.minWidth).toBe('120px');
    expect(pane.style.width).toBe('');
    done();
  });

  it('keeps the trigger width while the list is windowed', () => {
    const { pane, done } = open(true);
    expect(pane.style.width).toBe('120px');
    done();
  });

  it('keeps the trigger width for a windowed list that opens before its rows arrive', () => {
    const { pane, done } = open(true, []);
    expect(pane.style.width).toBe('120px');
    done();
  });
});

describe('WrTree overlay trigger width floor', () => {
  it('renders the trigger as the combobox host’s only element', () => {
    const fixture = TestBed.createComponent(OverlayHost);
    fixture.detectChanges();

    const host = (fixture.nativeElement as HTMLElement).querySelector('wr-tree')!;
    expect(host.classList).toContain('wr-tree--combobox');
    expect([...host.children].map(child => `${child.tagName}.${child.classList[0]}`)).toEqual([
      'BUTTON.wr-tree__trigger',
    ]);
    fixture.destroy();
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms field takes the user to its
 * control. Without a `focus()` of its own the directive calls `focus()` on the
 * HOST, and `<wr-tree>` is not focusable, so nothing moved. Where focus lands is
 * where Tab would land: the row holding the roving tab stop inline, the list
 * itself while windowed, and the trigger in overlay mode — which stays shut.
 */
describe('WrTree focused by its bound field', () => {
  @Component({
    imports: [FormField, WrTree],
    template: `
      <wr-tree
        ariaLabel="Folder"
        [nodes]="nodes"
        [openOn]="openOn()"
        [virtualScroll]="virtual()"
        [formField]="f.folder"
      />
    `,
  })
  class FocusHost {
    readonly nodes = NODES;
    readonly openOn = signal<'inline' | 'overlay'>('inline');
    readonly virtual = signal(false);
    private readonly model = signal<{ folder: string | null }>({ folder: null });
    readonly f = form(this.model);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FocusHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="treeitem"]')];

  const build = (setUp?: (host: FocusHost) => void): void => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FocusHost);
    setUp?.(fixture.componentInstance);
    fixture.detectChanges();
  };

  const focusField = (): void => {
    fixture.componentInstance.f.folder().focusBoundControl();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('focuses the row holding the tab stop', () => {
    build();
    focusField();

    expect(document.activeElement).toBe(rows()[0]);
    expect(rows()[0].getAttribute('tabindex')).toBe('0');
    expect(root().querySelector('wr-tree')!.contains(document.activeElement)).toBe(true);
  });

  it('follows the tab stop once the cursor has moved', async () => {
    build();
    rows()[0].focus();
    rows()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await fixture.whenStable();
    (document.activeElement as HTMLElement).blur();

    focusField();

    expect(document.activeElement).toBe(rows()[1]);
    expect(rows()[1].getAttribute('tabindex')).toBe('0');
  });

  it('focuses the list while windowed, where the list is the tab stop', () => {
    build(h => h.virtual.set(true));
    focusField();

    expect(document.activeElement).toBe(root().querySelector('.wr-tree__list'));
  });

  it('focuses the trigger in overlay mode, without opening the panel', () => {
    build(h => h.openOn.set('overlay'));
    focusField();

    const trigger = root().querySelector<HTMLButtonElement>('.wr-tree__trigger')!;
    expect(document.activeElement).toBe(trigger);
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    expect(document.querySelector('.wr-tree-panel')).toBeNull();
  });
});

describe('WrTree trigger size', () => {
  let fixture: ComponentFixture<SizeHost>;
  const host = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-tree')!;

  beforeEach(() => {
    fixture = TestBed.createComponent(SizeHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('carries no size modifier at md', () => {
    expect(host().className).not.toMatch(/wr-tree--(sm|md|lg)/);
  });

  it.each(['sm', 'lg'] as const)('puts size %s on the host, where the trigger reads it', size => {
    fixture.componentInstance.size.set(size);
    fixture.detectChanges();

    expect(host().classList).toContain(`wr-tree--${size}`);
    expect(host().querySelector('.wr-tree__trigger')).not.toBeNull();
  });

  it('sizes nothing inline, where there is no trigger', () => {
    fixture.componentInstance.openOn.set('inline');
    fixture.componentInstance.size.set('lg');
    fixture.detectChanges();

    expect(host().className).not.toMatch(/wr-tree--(sm|lg)/);
  });
});

describe('WrTree open and close from code', () => {
  @Component({
    imports: [WrTree],
    template: `<wr-tree
      openOn="overlay"
      ariaLabel="File"
      [nodes]="nodes"
      [disabled]="disabled()"
      [readonly]="readonly()"
      (opened)="opened.update(n => n + 1)"
      (closed)="closed.update(n => n + 1)"
    />`,
  })
  class ApiHost {
    readonly control = viewChild.required(WrTree);
    readonly disabled = signal(false);
    readonly readonly = signal(false);
    readonly opened = signal(0);
    readonly closed = signal(0);
    readonly nodes = NODES;
  }

  let fixture: ComponentFixture<ApiHost>;

  const host = (): ApiHost => fixture.componentInstance;
  const trigger = (): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-tree__trigger')!;
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-tree-panel');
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

describe('WrTree revealValue', () => {
  @Component({
    imports: [WrTree],
    template: `<wr-tree
      openOn="overlay"
      autoFocus
      [revealValue]="reveal()"
      [nodes]="nodes"
      [value]="value()"
      [(expanded)]="expanded"
    />`,
  })
  class RevealHost {
    readonly nodes = NODES;
    readonly reveal = signal(true);
    readonly value = signal<string | null>('main.ts');
    readonly expanded = signal<readonly string[]>([]);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<RevealHost>>;
  const open = async (): Promise<void> => {
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-tree__trigger')!.click();
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(RevealHost);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    await fixture.whenStable();
  });

  afterEach(() => {
    fixture.destroy();
    (fixture.nativeElement as HTMLElement).remove();
  });

  it('opens the branches above the value and puts the cursor on it', async () => {
    await open();

    expect([...fixture.componentInstance.expanded()].sort()).toEqual(['app', 'src']);
    expect(document.activeElement?.textContent?.trim()).toBe('main.ts');
  });

  it('keeps what was already open', async () => {
    fixture.componentInstance.expanded.set(['other']);
    await open();

    expect(fixture.componentInstance.expanded()).toContain('other');
    expect(fixture.componentInstance.expanded()).toContain('app');
  });

  it('does not inflate a branch the person closed, until the next open', async () => {
    await open();
    fixture.componentInstance.expanded.set([]);
    await fixture.whenStable();

    expect(fixture.componentInstance.expanded()).toEqual([]);
  });

  it('leaves `expanded` alone without the input, and without a value', async () => {
    fixture.componentInstance.reveal.set(false);
    await open();
    expect(fixture.componentInstance.expanded()).toEqual([]);

    await open();
    fixture.componentInstance.reveal.set(true);
    fixture.componentInstance.value.set(null);
    await fixture.whenStable();
    await open();
    expect(fixture.componentInstance.expanded()).toEqual([]);
  });
});
