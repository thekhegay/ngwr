import { Dir, type Direction, Directionality } from '@angular/cdk/bidi';
import { ScrollDispatcher } from '@angular/cdk/scrolling';
import { Component, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compileSass, matchedDeclarations } from '../spec-sass';

import { WrDrawerClose, WrDrawerContent, WrDrawerFooter, WrDrawerTitle } from './directives';
import { WrDrawer } from './drawer';
import type { WrDrawerAutoFocus, WrDrawerPosition } from './types';

@Component({
  imports: [WrDrawer],
  template: `
    <wr-drawer
      [(open)]="open"
      [position]="position()"
      [closable]="closable()"
      [closeOnEscape]="closeOnEscape()"
      [closeOnBackdropClick]="closeOnBackdropClick()"
      [closeLabel]="closeLabel()"
    >
      <p class="body">Drawer body</p>
    </wr-drawer>
  `,
})
class Host {
  readonly open = signal(false);
  readonly position = signal<WrDrawerPosition>('right');
  readonly closable = signal(true);
  readonly closeOnEscape = signal(true);
  readonly closeOnBackdropClick = signal(true);
  readonly closeLabel = signal<string | null>(null);
}

/** A title that can change identity or vanish while the drawer stays open. */
@Component({
  imports: [WrDrawer, WrDrawerTitle],
  template: `
    <wr-drawer [(open)]="open" [ariaLabel]="ariaLabel()">
      @if (showTitle()) {
        @if (long()) {
          <h2 wrDrawerTitle>Advanced filters</h2>
        } @else {
          <h2 wrDrawerTitle>Filters</h2>
        }
      }
      <p class="body">Drawer body</p>
    </wr-drawer>
  `,
})
class TitleHost {
  readonly open = signal(false);
  readonly showTitle = signal(true);
  readonly long = signal(false);
  readonly ariaLabel = signal<string | null>(null);
}

/**
 * The declarative half of the drawer — the imperative `WrDrawerManager` has its
 * own suite. The panel mounts into the CDK overlay container rather than the
 * fixture, so everything inside it is queried off `document`; the container
 * belongs to the TestBed's root injector, so it never outlives this file.
 *
 * `position` is a real mode axis, not a style flag: `bottom` is how the drawer
 * doubles as a bottom sheet, and each side lands its own overlay class that
 * consumer CSS targets.
 */
describe('WrDrawer', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer-overlay');
  const body = (): HTMLElement | null => document.querySelector<HTMLElement>('.body');
  const closeButton = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer__close');
  const backdrop = (): HTMLElement | null => document.querySelector<HTMLElement>('.cdk-overlay-backdrop');

  const open = (): void => {
    fixture.componentInstance.open.set(true);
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

  it('renders nothing until it is opened', () => {
    expect(panel()).toBeNull();
    expect(body()).toBeNull();
  });

  it('mounts its projected content on open', () => {
    open();

    expect(panel()).not.toBeNull();
    expect(body()!.textContent.trim()).toBe('Drawer body');
  });

  it('presents itself as a modal dialog', () => {
    open();

    // Modal is the promise the backdrop and the focus trap make; without the
    // role and `aria-modal` a screen reader keeps reading the page behind it.
    expect(panel()!.getAttribute('role')).toBe('dialog');
    expect(panel()!.getAttribute('aria-modal')).toBe('true');
  });

  it('names a drawer with no title by ariaLabel, and lets a title win', async () => {
    TestBed.resetTestingModule();
    const titled = TestBed.createComponent(TitleHost);
    titled.componentInstance.ariaLabel.set('Filters');
    titled.componentInstance.showTitle.set(false);
    titled.componentInstance.open.set(true);
    await titled.whenStable();

    expect(panel()!.getAttribute('aria-label')).toBe('Filters');
    expect(panel()!.hasAttribute('aria-labelledby')).toBe(false);

    titled.componentInstance.showTitle.set(true);
    await titled.whenStable();
    expect(panel()!.hasAttribute('aria-label')).toBe(false);
    expect(panel()!.getAttribute('aria-labelledby')).toBeTruthy();

    titled.destroy();
  });

  it('names the dialog from whichever title is in the panel right now', async () => {
    TestBed.resetTestingModule();
    const titled = TestBed.createComponent(TitleHost);
    titled.detectChanges();

    titled.componentInstance.open.set(true);
    await titled.whenStable();

    const named = (): string | null => panel()!.getAttribute('aria-labelledby');
    const titleId = (): string | null =>
      document.querySelector<HTMLElement>('.wr-drawer__title')?.getAttribute('id') ?? null;

    expect(named()).toBe(titleId());

    // The title is projected content, so it can be swapped or dropped while the
    // drawer stays open. Resolving the id once at open time left the attribute
    // naming an element that is no longer in the document, and a dangling
    // reference is not a name — the dialog announces as unnamed, with nothing on
    // screen to say so.
    titled.componentInstance.long.set(true);
    await titled.whenStable();

    expect(document.querySelector('.wr-drawer__title')!.textContent).toBe('Advanced filters');
    expect(named()).toBe(titleId());

    titled.componentInstance.showTitle.set(false);
    await titled.whenStable();

    expect(named()).toBeNull();

    titled.destroy();
  });

  it('does not rewrite aria-labelledby on renders that change nothing', async () => {
    TestBed.resetTestingModule();
    const titled = TestBed.createComponent(TitleHost);
    titled.detectChanges();
    titled.componentInstance.open.set(true);
    await titled.whenStable();

    const set = vi.spyOn(panel()!, 'setAttribute');
    const remove = vi.spyOn(panel()!, 'removeAttribute');
    titled.detectChanges();
    await titled.whenStable();
    titled.detectChanges();

    expect(set).not.toHaveBeenCalledWith('aria-labelledby', expect.anything());
    expect(remove).not.toHaveBeenCalledWith('aria-labelledby');
    titled.destroy();
  });

  it('takes itself back out of the document on close', () => {
    open();
    fixture.componentInstance.open.set(false);
    fixture.detectChanges();

    expect(panel()).toBeNull();
  });

  describe('the untitled panel', () => {
    /**
     * The dismiss button is absolutely positioned at an offset chosen to centre
     * it on the TITLE's first line. Give a drawer only content — the shape a
     * navigation panel takes — and the content starts at the top and runs under
     * it: the showcase's icon-set panel had the × covering the first menu row by
     * 24x16 px, with `elementFromPoint` at the button's centre returning the
     * button, so the row's corner was unclickable.
     *
     * jsdom resolves no stylesheet and has no layout, so the overlap itself is
     * not measurable here. The modifier IS: it is what reserves the strip, and
     * `.wr-*` classes are public API, so asserting it is asserting the contract
     * rather than a detail.
     */
    const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer__panel')!;

    it('reserves the corner when there is no title to sit beside', () => {
      fixture.componentInstance.open.set(true);
      fixture.detectChanges();

      expect(panel().classList.contains('wr-drawer__panel--closable')).toBe(true);
      expect(panel().classList.contains('wr-drawer__panel--untitled')).toBe(true);
    });

    it('does not reserve it when a title is projected', () => {
      const titled = TestBed.createComponent(TitleHost);
      titled.componentInstance.open.set(true);
      titled.detectChanges();

      const withTitle = document.querySelector<HTMLElement>('.wr-drawer__panel')!;
      expect(withTitle.classList.contains('wr-drawer__panel--untitled')).toBe(false);

      titled.destroy();
    });

    it('does not reserve it when there is no button either', () => {
      fixture.componentInstance.closable.set(false);
      fixture.componentInstance.open.set(true);
      fixture.detectChanges();

      expect(panel().classList.contains('wr-drawer__panel--untitled')).toBe(false);
    });
  });

  describe('position', () => {
    const positions: readonly WrDrawerPosition[] = ['left', 'right', 'top', 'bottom'];

    it('lands a side-specific class on the overlay, for every side', () => {
      for (const position of positions) {
        fixture.componentInstance.position.set(position);
        fixture.detectChanges();
        open();

        // Public API: consumer CSS targets these, and `bottom` is what makes
        // the drawer a bottom sheet rather than a side panel.
        expect(panel()!.className).toContain(`wr-drawer-overlay--${position}`);

        fixture.componentInstance.open.set(false);
        fixture.detectChanges();
      }
    });

    it('defaults to the right', () => {
      open();
      expect(panel()!.className).toContain('wr-drawer-overlay--right');
    });
  });

  describe('dismissal', () => {
    it('closes on Escape and writes back through the two-way binding', () => {
      open();
      escape();

      expect(fixture.componentInstance.open()).toBe(false);
      expect(panel()).toBeNull();
    });

    it('leaves an Escape that belongs to an input method alone', () => {
      open();

      document.body.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Escape', isComposing: true, bubbles: true, cancelable: true })
      );
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(true);
    });

    it('ignores Escape when told to', () => {
      fixture.componentInstance.closeOnEscape.set(false);
      fixture.detectChanges();
      open();

      escape();

      expect(fixture.componentInstance.open()).toBe(true);
    });

    it('closes on a backdrop click', () => {
      open();
      expect(backdrop()).not.toBeNull();

      backdrop()!.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(false);
    });

    it('keeps the backdrop but ignores its clicks when told to', () => {
      fixture.componentInstance.closeOnBackdropClick.set(false);
      fixture.detectChanges();
      open();

      backdrop()!.click();
      fixture.detectChanges();

      // The backdrop still has to be there — it is what makes the drawer read
      // as modal — it just must not dismiss.
      expect(backdrop()).not.toBeNull();
      expect(fixture.componentInstance.open()).toBe(true);
    });

    it('closes from its own dismiss button', () => {
      open();

      closeButton()!.click();
      fixture.detectChanges();

      expect(fixture.componentInstance.open()).toBe(false);
    });

    it('names the dismiss button in plain English with no i18n configured', () => {
      open();

      // `t()` hands back the KEY on a miss, so a bare call would name this
      // button "drawer.close" — a name axe cannot fault, because a name is
      // present. The manager path had exactly that bug.
      expect(closeButton()!.getAttribute('aria-label')).toBe('Close drawer');
    });

    it('lets the host override the dismiss label', () => {
      fixture.componentInstance.closeLabel.set('Close filters');
      fixture.detectChanges();
      open();

      expect(closeButton()!.getAttribute('aria-label')).toBe('Close filters');
    });

    it('renders no dismiss button when closable is off', () => {
      fixture.componentInstance.closable.set(false);
      fixture.detectChanges();
      open();

      expect(closeButton()).toBeNull();
      // Escape still has to work, or an unclosable drawer is a trap.
      escape();
      expect(fixture.componentInstance.open()).toBe(false);
    });
  });
});

/**
 * `hasBackdrop: false` is a NON-MODAL side panel. Nothing covers the page, so
 * nothing may trap the reader either: the page stays reachable by Tab and
 * pointer and keeps scrolling, an Escape pressed on the page belongs to the
 * page, and closing never drags focus back off something the reader moved to.
 * What a modal does on the way in and out still holds for focus that is INSIDE
 * the panel.
 *
 * jsdom lays nothing out, so the CDK's `InteractivityChecker` reads every
 * element as invisible and initial focus would never move: elements are handed
 * a box, which is a test-environment shim and not a claim about the component.
 */
describe('WrDrawer without a backdrop', () => {
  @Component({
    imports: [WrDrawer],
    template: `
      <button type="button" class="opener" (click)="open.set(true)">Open</button>
      <input class="page-field" />
      <wr-drawer [(open)]="open" [hasBackdrop]="hasBackdrop()" [closable]="false" autoFocus="first-tabbable">
        <button type="button" class="inside">Inside</button>
      </wr-drawer>
    `,
  })
  class PanelHost {
    readonly open = signal(false);
    readonly hasBackdrop = signal(false);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<PanelHost>>;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer-overlay');
  const q = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;
  const escapeFrom = (el: Element): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  const openFrom = async (opener: HTMLElement): Promise<void> => {
    opener.focus();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PanelHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('stays a dialog, without claiming to be modal', async () => {
    await openFrom(q('.opener'));

    expect(panel()!.getAttribute('role')).toBe('dialog');
    expect(panel()!.hasAttribute('aria-modal')).toBe(false);
    expect(document.querySelector('.cdk-overlay-backdrop')).toBeNull();
  });

  it('leaves the page reachable, and makes it inert only as a modal', async () => {
    const page = fixture.nativeElement as HTMLElement;
    await openFrom(q('.opener'));
    expect(page.hasAttribute('inert')).toBe(false);

    fixture.componentInstance.open.set(false);
    fixture.componentInstance.hasBackdrop.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    await openFrom(q('.opener'));
    expect(page.hasAttribute('inert')).toBe(true);

    fixture.componentInstance.open.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(page.hasAttribute('inert')).toBe(false);
  });

  it('still moves focus into the panel on open', async () => {
    await openFrom(q('.opener'));

    expect(document.activeElement).toBe(q('.inside'));
  });

  it('lets focus leave for the page, and leaves it there', async () => {
    await openFrom(q('.opener'));

    // No trap anchors to wrap Tab around, and no inert strategy pulling focus
    // back in — a modal trap re-focuses the panel a task after focus leaves it.
    expect(document.querySelectorAll('.cdk-focus-trap-anchor')).toHaveLength(0);
    q('.page-field').focus();
    await new Promise(resolve => setTimeout(resolve));

    expect(document.activeElement).toBe(q('.page-field'));
  });

  it('leaves the page scrolling', async () => {
    // The CDK's block strategy only engages on a page that can scroll at all.
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    await openFrom(q('.opener'));

    expect(document.documentElement.classList).not.toContain('cdk-global-scrollblock');
  });

  it('closes on Escape while focus is inside it', async () => {
    await openFrom(q('.opener'));

    escapeFrom(q('.inside'));

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('leaves an Escape pressed on the page to the page', async () => {
    await openFrom(q('.opener'));
    q('.page-field').focus();

    escapeFrom(q('.page-field'));

    expect(fixture.componentInstance.open()).toBe(true);
  });

  it('still closes on Escape after a click on its text drops focus to the body', async () => {
    await openFrom(q('.opener'));
    // A click on non-focusable content inside the panel focuses nothing, so
    // the browser parks focus on `<body>` — the commonest way of being inside.
    q('.inside').blur();
    expect(document.activeElement).toBe(document.body);

    escapeFrom(document.body);

    expect(fixture.componentInstance.open()).toBe(false);
  });

  it('returns focus to the opener when it closes from inside', async () => {
    await openFrom(q('.opener'));

    escapeFrom(q('.inside'));

    expect(document.activeElement).toBe(q('.opener'));
  });

  it('does not take focus back from a page field the reader moved to', async () => {
    await openFrom(q('.opener'));
    q('.page-field').focus();

    fixture.componentInstance.open.set(false);
    fixture.detectChanges();

    expect(document.activeElement).toBe(q('.page-field'));
  });

  it('is modal again with a backdrop', async () => {
    vi.spyOn(document.documentElement, 'scrollHeight', 'get').mockReturnValue(5000);
    // The block strategy restores the scroll position on close; jsdom has no `scroll()`.
    vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    fixture.componentInstance.hasBackdrop.set(true);
    await openFrom(q('.opener'));

    expect(panel()!.getAttribute('aria-modal')).toBe('true');
    expect(document.documentElement.classList).toContain('cdk-global-scrollblock');
    q('.page-field').focus();
    await new Promise(resolve => setTimeout(resolve));
    expect(document.activeElement).toBe(q('.inside'));
  });
});

/**
 * Every documented `[align]` on the footer directive — the drawer's half of the
 * pair `wr-dialog` also has, and emitted the same unconditional way.
 */
describe('WrDrawerFooter emits a modifier for every documented align', () => {
  @Component({
    imports: [WrDrawerFooter],
    template: `<div wrDrawerFooter [align]="align()">Actions</div>`,
  })
  class FooterHost {
    readonly align = signal<'start' | 'center' | 'end'>('end');
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FooterHost>>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FooterHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it.each<'start' | 'center' | 'end'>(['start', 'center', 'end'])('align %s', align => {
    fixture.componentInstance.align.set(align);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelector('div')!.classList).toContain(
      `wr-drawer__footer--${align}`
    );
  });
});

/**
 * The CDK reads an overlay's size and position strategy once, in `create()`,
 * and the drawer is created by the write to `open`. An input that changes
 * afterwards has to be carried over by hand, or the drawer keeps the size and
 * the side it opened with until it is closed.
 */
describe('WrDrawer follows its size and side while it is open', () => {
  @Component({
    imports: [WrDrawer],
    template: `
      <wr-drawer
        [(open)]="open"
        [position]="position()"
        [width]="width()"
        [height]="height()"
        [maxHeight]="maxHeight()"
        [hasBackdrop]="hasBackdrop()"
      >
        <p class="body">Drawer body</p>
      </wr-drawer>
    `,
  })
  class SizeHost {
    readonly open = signal(false);
    readonly position = signal<WrDrawerPosition>('right');
    readonly width = signal('320px');
    readonly height = signal('240px');
    readonly maxHeight = signal<string | null>(null);
    readonly hasBackdrop = signal(true);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<SizeHost>>;
  let host: SizeHost;

  const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-overlay')!;
  /** What the CDK places the pane with: `justify-content` and `align-items` on its wrapper. */
  const wrapper = (): HTMLElement => pane().parentElement!;
  const backdrop = (): HTMLElement | null => document.querySelector<HTMLElement>('.cdk-overlay-backdrop');

  const openAt = async (position: WrDrawerPosition): Promise<void> => {
    host.position.set(position);
    host.open.set(true);
    await fixture.whenStable();
  };

  beforeEach(() => {
    // The block strategy restores the scroll position on close; jsdom has no `scroll()`.
    vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(SizeHost);
    host = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('resizes a side drawer when its width changes', async () => {
    await openAt('right');
    expect(pane().style.width).toBe('320px');

    host.width.set('480px');
    await fixture.whenStable();

    expect(pane().style.width).toBe('480px');
  });

  it('resizes a bottom drawer when its height or its cap changes', async () => {
    await openAt('bottom');
    expect(pane().style.height).toBe('240px');
    expect(pane().style.maxHeight).toBe('');

    host.height.set('360px');
    host.maxHeight.set('80vh');
    await fixture.whenStable();

    expect(pane().style.height).toBe('360px');
    expect(pane().style.maxHeight).toBe('80vh');

    host.maxHeight.set(null);
    await fixture.whenStable();

    expect(pane().style.maxHeight).toBe('');
  });

  it('moves the panel to the other side, with the class consumer CSS targets', async () => {
    await openAt('right');
    expect(wrapper().style.justifyContent).toBe('flex-end');
    const opened = pane();

    host.position.set('left');
    await fixture.whenStable();

    // The same pane: the drawer moves, it is not closed and opened again.
    expect(pane()).toBe(opened);
    expect(wrapper().style.justifyContent).toBe('flex-start');
    expect(pane().classList).toContain('wr-drawer-overlay--left');
    expect(pane().classList).not.toContain('wr-drawer-overlay--right');
    expect(pane().querySelector('.wr-drawer__panel')!.classList).toContain('wr-drawer__panel--left');
  });

  it('swaps the sizing axis when a side drawer becomes a bottom one', async () => {
    await openAt('right');

    host.position.set('bottom');
    await fixture.whenStable();

    expect(wrapper().style.alignItems).toBe('flex-end');
    expect(wrapper().style.justifyContent).toBe('center');
    expect(pane().style.width).toBe('100vw');
    expect(pane().style.height).toBe('240px');

    host.position.set('right');
    await fixture.whenStable();

    expect(pane().style.width).toBe('320px');
    expect(pane().style.height).toBe('');
  });

  it('drops and restores the backdrop while it is open', async () => {
    await openAt('right');
    expect(backdrop()).not.toBeNull();

    host.hasBackdrop.set(false);
    await fixture.whenStable();

    expect(host.open()).toBe(true);
    expect(backdrop()).toBeNull();
    expect(pane().hasAttribute('aria-modal')).toBe(false);

    host.hasBackdrop.set(true);
    await fixture.whenStable();

    expect(backdrop()).not.toBeNull();
    expect(pane().getAttribute('aria-modal')).toBe('true');
  });
});

/**
 * A drawer outlives a direction change — this site's own LTR/RTL switch is a
 * menu item, so the flip always arrives with something already open — and the
 * CDK captures the direction as a string when the overlay is created, writes it
 * once on attach, and never looks again.
 *
 * It takes BOTH halves of the follower to leave a `left` drawer where it is:
 * the attribute goes on the flex wrapper the panel is placed inside, so writing
 * it alone reverses that wrapper's main axis and slides the drawer across, and
 * re-applying the strategy is what swaps `flex-start` for `flex-end` to cancel
 * it. Hence the two assertions — the attribute, and the placement it moves.
 */
describe('WrDrawer follows a direction change while it is open', () => {
  @Component({
    imports: [WrDrawer],
    template: `<wr-drawer [(open)]="open" position="left"><p class="body">Drawer body</p></wr-drawer>`,
  })
  class DirHost {
    readonly open = signal(false);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<DirHost>>;
  let dir: Directionality;

  /** What the CDK writes `dir` and `justify-content` on: the pane's wrapper. */
  const wrapper = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-overlay')!.parentElement!;

  const setOpen = async (next: boolean): Promise<void> => {
    fixture.componentInstance.open.set(next);
    await fixture.whenStable();
  };

  /** A signal write is state, not an event: it lands on the next pass. */
  const flip = async (next: Direction): Promise<void> => {
    dir.valueSignal.set(next);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DirHost);
    dir = TestBed.inject(Directionality);
    fixture.detectChanges();
    await setOpen(true);
  });

  afterEach(() => fixture.destroy());

  it('rewrites the panel’s dir, so the content inside it mirrors with the page', async () => {
    expect(wrapper().getAttribute('dir')).toBe('ltr');

    await flip('rtl');

    expect(wrapper().getAttribute('dir')).toBe('rtl');
  });

  it('keeps a left drawer on the physical left, which is what `position` promises', async () => {
    expect(wrapper().style.justifyContent).toBe('flex-start');

    await flip('rtl');

    // `flex-end` on an RTL row IS the physical left. Without the reposition the
    // wrapper would keep `flex-start` under a reversed axis and the drawer
    // would be on the right — with its rounded corners and its safe-area
    // padding still cut for a left-anchored panel.
    expect(wrapper().style.justifyContent).toBe('flex-end');
  });

  it('gives a reopened drawer a follower of its own', async () => {
    await setOpen(false);
    await setOpen(true);

    await flip('rtl');

    expect(wrapper().getAttribute('dir')).toBe('rtl');
  });
});

/**
 * A CDK `[dir]` island is a region of the PAGE, and a global overlay is not in
 * it: the panel is appended to the overlay container on `<body>`, and the CDK
 * stamps it with the direction it read from the APPLICATION's `Directionality`
 * — `createOverlayRef` resolves that off the `Overlay`'s own injector, which
 * `WR_OVERLAY` parents to the environment one, where a node-level
 * `[dir]` never appears. The follower reads that same instance, and these two
 * cases are what hold it there: an island must not rewrite a panel one pass
 * after it opened, and must not shadow a real application flip either.
 *
 * `WrDrawerManager` is the other half of the argument. It is a root service
 * with no island to read, and the declarative and imperative halves of one
 * component — same panel classes, same stylesheet — cannot answer differently
 * about the same page.
 */
describe('WrDrawer follows the application, not a scoped [dir] island', () => {
  @Component({
    imports: [Dir, WrDrawer],
    template: `
      <div [dir]="island()">
        <wr-drawer [(open)]="open" position="left"><p class="body">Drawer body</p></wr-drawer>
      </div>
    `,
  })
  class IslandHost {
    readonly open = signal(false);
    readonly island = signal<Direction>('rtl');
  }

  let fixture: ReturnType<typeof TestBed.createComponent<IslandHost>>;
  let app: Directionality;

  const wrapper = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-overlay')!.parentElement!;

  const open = async (): Promise<void> => {
    fixture.componentInstance.open.set(true);
    await fixture.whenStable();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(IslandHost);
    app = TestBed.inject(Directionality);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('leaves a panel opened inside an rtl island on the application’s direction', async () => {
    await open();
    // A second pass on purpose: the watch's first run lands after the panel is
    // in the document, so a follower reading the island would flip it HERE —
    // a change to what the drawer renders rather than the follow this is.
    await fixture.whenStable();

    expect(wrapper().getAttribute('dir')).toBe('ltr');
    expect(wrapper().style.justifyContent).toBe('flex-start');
  });

  it('still follows an application flip the island does not make', async () => {
    fixture.componentInstance.island.set('ltr');
    await fixture.whenStable();
    await open();

    app.valueSignal.set('rtl');
    await fixture.whenStable();

    expect(wrapper().getAttribute('dir')).toBe('rtl');
  });
});

/**
 * Without `exportAs` a template cannot reach the directive at all -
 * `#t="wrDrawerTitle"` fails to compile rather than resolving to nothing - so
 * mounting the host is half the assertion. The other half is that the reference
 * is the directive and not the heading it sits on: `id` is what a consumer
 * reads to point an `aria-labelledby` of their own at the title.
 */
describe('WrDrawerTitle template reference', () => {
  @Component({
    imports: [WrDrawerTitle],
    template: `<h2 wrDrawerTitle #ref="wrDrawerTitle">Filters</h2>`,
  })
  class ExportHost {
    readonly title = viewChild.required<WrDrawerTitle>('ref');
  }

  it('publishes the instance as `wrDrawerTitle`', () => {
    TestBed.resetTestingModule();

    const fixture = TestBed.createComponent(ExportHost);
    fixture.detectChanges();

    const title = fixture.componentInstance.title();
    expect(title).toBeInstanceOf(WrDrawerTitle);
    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.id).toBe(title.id);

    fixture.destroy();
  });

  it('keeps an id the consumer set, and publishes it', () => {
    @Component({
      imports: [WrDrawerTitle],
      template: `<h2 wrDrawerTitle id="my-title" #ref="wrDrawerTitle">Filters</h2>`,
    })
    class OwnIdHost {
      readonly title = viewChild.required<WrDrawerTitle>('ref');
    }
    TestBed.resetTestingModule();

    const fixture = TestBed.createComponent(OwnIdHost);
    fixture.detectChanges();

    expect((fixture.nativeElement as HTMLElement).querySelector('h2')?.id).toBe('my-title');
    expect(fixture.componentInstance.title().id).toBe('my-title');

    fixture.destroy();
  });
});

describe('WrDrawer autoFocus', () => {
  @Component({
    imports: [WrDrawer],
    template: `
      <button type="button" class="opener">Open</button>
      <wr-drawer [(open)]="open" [closable]="false" [autoFocus]="mode()">
        <button type="button" class="inside">Inside</button>
        @if (marked()) {
          <input class="wanted" cdkFocusInitial />
        }
      </wr-drawer>
    `,
  })
  class AutoHost {
    readonly open = signal(false);
    readonly mode = signal<WrDrawerAutoFocus>('dialog');
    readonly marked = signal(false);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<AutoHost>>;
  const q = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector)!;

  const openIn = async (mode?: WrDrawerAutoFocus, marked = false): Promise<void> => {
    if (mode !== undefined) fixture.componentInstance.mode.set(mode);
    fixture.componentInstance.marked.set(marked);
    fixture.detectChanges();
    q('.opener').focus();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    TestBed.tick();
    await fixture.whenStable();
  };

  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getClientRects').mockReturnValue([
      new DOMRect(0, 0, 120, 32),
    ] as unknown as DOMRectList);
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(AutoHost);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('focuses the panel by default', async () => {
    await openIn();
    expect(document.activeElement).toBe(q('.wr-drawer-overlay'));
  });

  it('focuses the first tabbable element with "first-tabbable"', async () => {
    await openIn('first-tabbable');
    expect(document.activeElement).toBe(q('.inside'));
  });

  it('leaves focus where it was with false', async () => {
    await openIn(false);
    expect(document.activeElement).toBe(q('.opener'));
  });

  for (const mode of ['first-tabbable', 'dialog', false] as const) {
    it(`lets cdkFocusInitial win and returns focus on close, ${String(mode)}`, async () => {
      await openIn(mode, true);
      expect(document.activeElement).toBe(q('.wanted'));

      fixture.componentInstance.open.set(false);
      fixture.detectChanges();
      await fixture.whenStable();
      expect(document.activeElement).toBe(q('.opener'));
    });

    it(`keeps Tab inside, ${String(mode)}`, async () => {
      await openIn(mode);
      const anchors = document.querySelectorAll<HTMLElement>('.cdk-focus-trap-anchor');
      anchors[anchors.length - 1].focus();
      expect(document.activeElement).toBe(q('.inside'));
    });
  }
});

@Component({
  imports: [WrButton, WrDrawer, WrDrawerClose],
  template: `
    <wr-drawer [(open)]="open" [keepOpen]="saving()" [closable]="closable()">
      <button type="button" class="cancel" wrDrawerClose>Cancel</button>
      <a wr-btn class="off" disabled wrDrawerClose>Off</a>
    </wr-drawer>
  `,
})
class KeepOpenHost {
  readonly open = signal(true);
  readonly saving = signal(false);
  readonly closable = signal(true);
}

describe('WrDrawer keepOpen', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<KeepOpenHost>>;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer-overlay');
  const backdrop = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-backdrop')!;
  const dismiss = (): HTMLButtonElement => document.querySelector<HTMLButtonElement>('.wr-drawer__close')!;
  const cancel = (): HTMLButtonElement => panel()!.querySelector<HTMLButtonElement>('.cancel')!;
  const escape = (): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    panel()!.dispatchEvent(event);
    return event;
  };
  const hold = async (saving: boolean): Promise<void> => {
    fixture.componentInstance.saving.set(saving);
    await fixture.whenStable();
  };

  const dismissals: readonly (readonly [string, () => void])[] = [
    ['Escape', () => void escape()],
    ['a backdrop click', () => backdrop().click()],
    ['the dismiss button', () => dismiss().click()],
    ['[wrDrawerClose]', () => cancel().click()],
  ];

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(KeepOpenHost);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  for (const [name, act] of dismissals) {
    it(`ignores ${name} while held and closes on it once released`, async () => {
      await hold(true);

      act();
      await fixture.whenStable();
      expect(panel()).toBeTruthy();
      expect(fixture.componentInstance.open()).toBe(true);

      await hold(false);
      act();
      await fixture.whenStable();
      expect(panel()).toBeNull();
      expect(fixture.componentInstance.open()).toBe(false);
    });
  }

  it('holds from the moment the input turns true, before the next render', () => {
    fixture.componentInstance.saving.set(true);
    fixture.detectChanges();
    backdrop().click();
    dismiss().click();

    expect(escape().defaultPrevented).toBe(true);
    expect(panel()).toBeTruthy();
  });

  it('disables the dismiss button while held and enables it after', async () => {
    expect(dismiss().disabled).toBe(false);

    await hold(true);
    expect(dismiss().disabled).toBe(true);

    await hold(false);
    expect(dismiss().disabled).toBe(false);
  });

  it('disables a dismiss button that appears while held', async () => {
    fixture.componentInstance.closable.set(false);
    await hold(true);
    expect(document.querySelector('.wr-drawer__close')).toBeNull();

    fixture.componentInstance.closable.set(true);
    await fixture.whenStable();

    expect(dismiss().disabled).toBe(true);
  });

  it('opens held with a disabled dismiss button', async () => {
    fixture.componentInstance.open.set(false);
    await hold(true);

    fixture.componentInstance.open.set(true);
    await fixture.whenStable();

    expect(dismiss().disabled).toBe(true);
  });

  it('moves focus to the panel when the dismiss button is disabled under it', async () => {
    dismiss().focus();

    await hold(true);

    expect(document.activeElement).toBe(panel());
  });

  it('marks a [wrDrawerClose] host aria-disabled while held, and never sets disabled on it', async () => {
    await hold(true);

    expect(cancel().getAttribute('aria-disabled')).toBe('true');
    expect(cancel().classList.contains('wr-drawer-close--disabled')).toBe(true);
    expect(cancel().disabled).toBe(false);

    await hold(false);

    expect(cancel().hasAttribute('aria-disabled')).toBe(false);
    expect(cancel().classList.contains('wr-drawer-close--disabled')).toBe(false);
  });

  it("leaves an app-disabled button's own aria-disabled alone, held or not", async () => {
    const off = (): HTMLElement => panel()!.querySelector<HTMLElement>('.off')!;

    expect(off().getAttribute('aria-disabled')).toBe('true');
    await hold(true);
    expect(off().getAttribute('aria-disabled')).toBe('true');
    await hold(false);
    expect(off().getAttribute('aria-disabled')).toBe('true');
  });

  it('still closes when the app sets open to false while held', async () => {
    await hold(true);

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(panel()).toBeNull();
  });
});

@Component({
  imports: [WrDrawer, WrDrawerContent, WrDrawerFooter],
  template: `
    <wr-drawer [open]="true">
      <form>
        <div wrDrawerContent>Fields</div>
        <div wrDrawerFooter><button type="submit">Save</button></div>
      </form>
    </wr-drawer>
  `,
})
class FormHost {}

describe('a form around the content and the footer of <wr-drawer>', () => {
  it('is a bounded column, so the content scrolls', async () => {
    const form = TestBed.createComponent(FormHost);
    await form.whenStable();

    const styles = matchedDeclarations(compileSass(`@use 'drawer/styles';`), document.querySelector('form')!);
    expect(styles.get('flex-direction')).toBe('column');
    expect(styles.get('min-height')).toBe('0');
    form.destroy();
  });
});

describe('the drawer body and the scroll dispatcher', () => {
  it('registers, so a panel opened inside it follows its trigger', async () => {
    const fixture = TestBed.createComponent(FormHost);
    await fixture.whenStable();

    const seen: unknown[] = [];
    const sub = TestBed.inject(ScrollDispatcher)
      .scrolled(0)
      .subscribe(scrollable => seen.push(scrollable));
    // Not bubbling, as an element's scroll, so only a registered scrollable is heard.
    document.querySelector('.wr-drawer__content')!.dispatchEvent(new Event('scroll'));
    sub.unsubscribe();

    expect(seen).toHaveLength(1);
    fixture.destroy();
  });
});

describe('a <wr-drawer> with closeOnEscape off, over another', () => {
  @Component({
    imports: [WrDrawer],
    template: `
      <wr-drawer [(open)]="first">Under</wr-drawer>
      <wr-drawer [(open)]="second" [closeOnEscape]="escapes()">Over</wr-drawer>
    `,
  })
  class StackHost {
    readonly first = signal(false);
    readonly second = signal(false);
    readonly escapes = signal(false);
  }

  it('keeps Escape, and reads the input when the key arrives', async () => {
    const fixture = TestBed.createComponent(StackHost);
    const { first, second, escapes } = fixture.componentInstance;
    const escape = async (): Promise<void> => {
      document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));
      await fixture.whenStable();
    };
    first.set(true);
    await fixture.whenStable();
    second.set(true);
    await fixture.whenStable();

    await escape();
    expect([first(), second()]).toEqual([true, true]);

    escapes.set(true);
    await fixture.whenStable();
    await escape();
    expect([first(), second()]).toEqual([true, false]);
    fixture.destroy();
  });
});
