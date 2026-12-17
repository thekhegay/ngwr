import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Location } from '@angular/common';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrTour } from './tour';
import type { WrTourStep } from './types';

@Component({
  template: `<div id="one">one</div>
    <div id="two">two</div>
    <button type="button" id="opener">Tour</button>`,
})
class Host {}

/**
 * `WrTour` is a root service that mounts a popup into a CDK overlay, so the card
 * is queried off the document rather than the fixture. It also reaches outside
 * both: the cut-out is a bare div appended to `document.body`, and Escape is bound
 * on the document — which makes teardown a contract in its own right, not an
 * implementation detail.
 */
describe('WrTour', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let tour: WrTour;
  let traps: { destroy: ReturnType<typeof vi.fn> }[];
  let createTrap: ReturnType<typeof vi.fn>;

  const STEPS: readonly WrTourStep[] = [
    { target: '#one', title: 'First', content: 'Look here' },
    { target: '#two', content: 'Then here' },
  ];

  const popup = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-tour-popup');
  const spotlight = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-tour__spotlight');
  const progress = (): string => popup()!.querySelector('.wr-tour-popup__progress')!.textContent.trim();
  const title = (): string | null => popup()!.querySelector('.wr-tour-popup__title')?.textContent?.trim() ?? null;
  const actionLabels = (): string[] =>
    [...popup()!.querySelectorAll('.wr-tour-popup__actions button')].map(el => el.textContent.trim());
  const sync = (): void => fixture.detectChanges();

  const escape = (init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true, ...init });
    document.dispatchEvent(event);
    sync();
    return event;
  };

  beforeEach(() => {
    // jsdom implements no `scrollIntoView`, and the tour calls it on every step's
    // target — production code should not carry a guard for a test environment.
    Element.prototype.scrollIntoView = (): undefined => undefined;
    traps = [];
    createTrap = vi.fn(() => {
      const trap = { destroy: vi.fn(), focusInitialElementWhenReady: () => Promise.resolve(true) };
      traps.push(trap);
      return trap;
    });

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: ConfigurableFocusTrapFactory, useValue: { create: createTrap } }],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    tour = TestBed.inject(WrTour);
  });

  afterEach(() => {
    tour.stop();
    fixture.destroy();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('sits idle until it is started', () => {
    expect(tour.active()).toBe(false);
    expect(tour.index()).toBe(-1);
    expect(tour.total()).toBe(0);
    expect(tour.step()).toBeNull();
    expect(popup()).toBeNull();
  });

  it('opens the first step as a named modal card with a cut-out', () => {
    tour.start(STEPS);
    sync();

    expect(tour.active()).toBe(true);
    expect(popup()!.getAttribute('role')).toBe('dialog');
    expect(popup()!.getAttribute('aria-modal')).toBe('true');
    // The name carries both the step title and where the user is.
    const named = popup()!.getAttribute('aria-labelledby')!.split(' ');
    expect(named.map(id => popup()!.querySelector(`[id="${id}"]`)!.textContent.trim())).toEqual([
      'First',
      'Step 1 of 2',
    ]);
    expect(title()).toBe('First');
    expect(progress()).toBe('Step 1 of 2');

    expect(spotlight()).not.toBeNull();
    expect(spotlight()!.getAttribute('aria-hidden')).toBe('true');
  });

  it('walks forward and back, and finishes past the end', () => {
    tour.start(STEPS);
    sync();
    expect(actionLabels()).toEqual(['Skip tour', 'Next']);

    tour.next();
    sync();
    expect(progress()).toBe('Step 2 of 2');
    expect(title()).toBeNull();
    expect(actionLabels()).toEqual(['Skip tour', 'Back', 'Done']);

    tour.prev();
    sync();
    expect(tour.index()).toBe(0);

    tour.next();
    tour.next();
    sync();
    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
    expect(spotlight()).toBeNull();
  });

  it('stays put when asked to go back from the first step', () => {
    tour.start(STEPS);
    tour.prev();
    sync();
    expect(tour.index()).toBe(0);
  });

  it('skips a step whose target is not in the document', () => {
    tour.start([STEPS[0], { target: '#nowhere', content: 'gone' }, STEPS[1]]);
    sync();
    expect(tour.index()).toBe(0);

    tour.next();
    sync();
    // Straight past the missing one rather than showing a card pointing at nothing.
    expect(tour.index()).toBe(2);
    expect(progress()).toBe('Step 3 of 3');
  });

  it('skips a step whose target is in the page but not rendered', () => {
    // jsdom has no layout, so `checkVisibility` is stood in for what a browser answers.
    const hide = (selector: string): void => {
      document.querySelector<HTMLElement>(selector)!.checkVisibility = () => false;
    };
    hide('#two');
    tour.start([STEPS[0], STEPS[1], { target: '#opener', content: 'Last' }]);
    sync();
    expect(actionLabels()).toEqual(['Skip tour', 'Next']);

    tour.next();
    sync();
    expect(tour.index()).toBe(2);
    expect(progress()).toBe('Step 3 of 3');

    // Hidden while its own step is shown: skipped on the next re-measure, and the tour ends past it.
    hide('#opener');
    window.dispatchEvent(new Event('resize'));
    sync();
    expect(tour.active()).toBe(false);
  });

  it('moves on when the target leaves the page during its step, and ends past the last', () => {
    tour.start(STEPS);
    sync();
    document.querySelector('#one')!.remove();
    window.dispatchEvent(new Event('resize'));
    sync();

    expect(progress()).toContain('2');
    expect(title()).toBeNull();

    document.querySelector('#two')!.remove();
    window.dispatchEvent(new Event('resize'));
    sync();

    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
    expect(spotlight()).toBeNull();
  });

  it('stays on the step when a new element takes the place of its target', () => {
    tour.start(STEPS);
    sync();
    const before = progress();
    const old = document.querySelector('#one')!;
    old.replaceWith(old.cloneNode(true));
    window.dispatchEvent(new Event('resize'));
    sync();

    expect(progress()).toBe(before);
    expect(popup()).not.toBeNull();
    expect(document.querySelectorAll('.wr-tour__spotlight').length).toBe(1);
  });

  it('offers Done on the last REACHABLE step', () => {
    // The primary button used to read "Next" here and then end the tour when
    // pressed, because `isLast` compared against the raw step count and the
    // trailing step could never be shown.
    tour.start([STEPS[0], { target: '#nowhere', content: 'gone' }]);
    sync();

    expect(tour.index()).toBe(0);
    expect(actionLabels()).toEqual(['Skip tour', 'Done']);
  });

  it('offers no Back on the first REACHABLE step', () => {
    // The mirror of the case above. A leading step whose target is missing gets
    // skipped, so the tour opens on index 1 — and `isFirst` compared against the
    // raw index, putting a Back button on the very first card the user sees. It
    // did nothing at all: `prev()` walks off the start and returns without moving.
    tour.start([{ target: '#nowhere', content: 'gone' }, STEPS[1]]);
    sync();

    expect(tour.index()).toBe(1);
    expect(actionLabels()).toEqual(['Skip tour', 'Done']);
  });

  it('reads idle on every state signal, before a tour and after one', () => {
    // `stop()` reset neither, so a finished tour left both holding whatever its
    // last step had answered while `active`, `index`, `total` and `step` all
    // reported idle — a "resume tour" affordance built off these read a tour
    // that had ended. The resting pair is asymmetric on purpose: `isFirst` is
    // `true` so `@if (!tour.isFirst())` around a Back button hides it when
    // nothing is running.
    const idle = (): unknown[] => [
      tour.active(),
      tour.index(),
      tour.total(),
      tour.step(),
      tour.isFirst(),
      tour.isLast(),
    ];

    expect(idle()).toEqual([false, -1, 0, null, true, false]);

    tour.start(STEPS);
    sync();
    tour.next();
    sync();
    expect(tour.isLast()).toBe(true);

    tour.stop();
    sync();
    expect(idle()).toEqual([false, -1, 0, null, true, false]);
  });

  it('closes on Escape', () => {
    tour.start(STEPS);
    sync();
    const event = escape();

    expect(event.defaultPrevented).toBe(true);
    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
  });

  it('leaves an Escape that something else already handled alone', () => {
    // A tour step can sit inside a dialog, and the tour's listener is on the
    // document — without this guard one Escape closed both.
    tour.start(STEPS);
    sync();

    const event = new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true });
    event.preventDefault();
    document.dispatchEvent(event);
    sync();

    expect(tour.active()).toBe(true);
  });

  it.each([
    [true, 'instant'],
    [false, 'smooth'],
  ])('scrolls to a target with reduced motion %s as %s', (reduced, behavior) => {
    const scroll = vi.fn();
    Element.prototype.scrollIntoView = scroll;
    vi.stubGlobal(
      'matchMedia',
      vi.fn(() => ({ matches: reduced }))
    );
    try {
      tour.start(STEPS);
      sync();

      expect(scroll).toHaveBeenCalledWith(expect.objectContaining({ behavior }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('puts the cut-out in the top layer before the card, so the card paints above it', () => {
    const shown: Element[] = [];
    // jsdom has no popover API; the CDK and the tour both ask for the top layer.
    (HTMLElement.prototype as { showPopover?: unknown }).showPopover = function (this: Element): void {
      shown.push(this);
    };
    try {
      tour.start(STEPS);
      sync();

      const card = shown.findIndex(el => el.querySelector('.wr-tour-popup'));
      expect(spotlight()!.getAttribute('popover')).toBe('manual');
      expect(shown.indexOf(spotlight()!)).toBeGreaterThanOrEqual(0);
      expect(shown.indexOf(spotlight()!)).toBeLessThan(card);
    } finally {
      delete (HTMLElement.prototype as { showPopover?: unknown }).showPopover;
    }
  });

  it('leaves an Escape that belongs to an input method alone', () => {
    tour.start(STEPS);
    sync();

    const event = escape({ isComposing: true });

    expect(event.defaultPrevented).toBe(false);
    expect(tour.active()).toBe(true);
  });

  it('hands focus back to whatever opened it', () => {
    const opener = (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('#opener')!;
    opener.focus();

    tour.start(STEPS);
    sync();
    tour.stop();
    sync();

    expect(document.activeElement).toBe(opener);
  });

  it('destroys each step trap instead of stacking them up', () => {
    // The trap was created into a local and never destroyed, so every step left a
    // live `FocusTrapManager` registration and a capture-phase document focus
    // listener behind it — one per step, for the life of the page.
    tour.start(STEPS);
    sync();
    tour.next();
    sync();
    tour.stop();
    sync();

    expect(createTrap).toHaveBeenCalledTimes(2);
    expect(traps.every(trap => trap.destroy.mock.calls.length === 1)).toBe(true);
  });

  it('restarts cleanly rather than stacking overlays', () => {
    tour.start(STEPS);
    sync();
    tour.start(STEPS);
    sync();

    expect(document.querySelectorAll('.wr-tour-popup').length).toBe(1);
    expect(document.querySelectorAll('.wr-tour__spotlight').length).toBe(1);
  });

  it('ends when the URL changes, taking the card and the cut-out with it', () => {
    // Following a link mid-tour left the card on the next page pointing at an
    // element the router had removed, the cut-out's shadow dimming everything.
    tour.start(STEPS);
    sync();
    expect(popup()).not.toBeNull();

    TestBed.inject(Location).go('/elsewhere');
    sync();

    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
    expect(spotlight()).toBeNull();
  });

  it("under 'path' runs on through a query or fragment change and ends when the path changes", () => {
    const location = TestBed.inject(Location);
    location.go('/list');
    tour.start(STEPS, { closeOnNavigation: 'path' });
    sync();

    location.go('/list', 'step=2');
    location.go('/list#top');
    sync();
    expect(tour.active()).toBe(true);
    expect(popup()).not.toBeNull();

    location.go('/elsewhere');
    sync();
    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
  });

  it('stays through a navigation when told not to close on it', () => {
    tour.start(STEPS, { closeOnNavigation: false });
    sync();

    TestBed.inject(Location).go('/elsewhere');
    sync();

    expect(tour.active()).toBe(true);
  });

  it('stops watching the URL once the tour is over', async () => {
    tour.start(STEPS);
    sync();
    tour.stop();
    await Promise.resolve();

    // A later tour is not ended by a navigation the first one heard about.
    tour.start(STEPS);
    sync();
    const stop = vi.spyOn(tour, 'stop');
    TestBed.inject(Location).go('/elsewhere');
    expect(stop).toHaveBeenCalledTimes(1);
  });

  it('does nothing when handed an empty list', () => {
    tour.start([]);
    sync();
    expect(tour.active()).toBe(false);
    expect(popup()).toBeNull();
  });
});

describe('WrTour when its injector goes away mid-tour', () => {
  it('takes the cut-out and the document listener with it', () => {
    Element.prototype.scrollIntoView = (): undefined => undefined;
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    TestBed.inject(WrTour).start([{ target: '#one', content: 'Look here' }]);
    fixture.detectChanges();
    expect(document.querySelector('.wr-tour__spotlight')).not.toBeNull();

    // A root service with no destroy hook leaves its body node and its document
    // keydown listener behind — in a test run that means the next file inherits them.
    TestBed.resetTestingModule();

    expect(document.querySelector('.wr-tour__spotlight')).toBeNull();
    expect(document.querySelector('.wr-tour-popup')).toBeNull();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });
});

/**
 * A tour is long-lived by nature — a card can sit on screen while the user goes
 * looking through a settings menu — and the CDK reads the direction ONCE, as a
 * string, when the overlay is created. It writes it as the host's `dir` on
 * attach and never looks again, so without the follower a page that mirrors
 * mid-tour leaves the card rendering the old way round, with the 12px that held
 * it clear of the spotlight now pointing INTO the target.
 *
 * The real `Directionality` is flipped rather than a `{ value, change }` double:
 * the state IS `valueSignal`, `value` is a getter over it, and the root instance
 * emits `change` for nobody.
 */
describe('WrTour when the direction flips mid-step', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let tour: WrTour;
  let dir: Directionality;

  const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-tour-overlay')!;
  /** `dir` goes on the host wrapper; `panelClass` lands on the pane inside it. */
  const paneDir = (): string | null => pane().parentElement!.getAttribute('dir');

  /** A signal write is state, not an event: it lands on the next change detection. */
  const flipTo = (direction: Direction): void => {
    dir.valueSignal.set(direction);
    TestBed.tick();
  };

  const step = (target: string): WrTourStep => ({ target, content: 'Look here', placement: 'left' });

  beforeEach(() => {
    Element.prototype.scrollIntoView = (): undefined => undefined;
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: ConfigurableFocusTrapFactory,
          useValue: {
            create: () => ({
              destroy: (): undefined => undefined,
              focusInitialElementWhenReady: () => Promise.resolve(true),
            }),
          },
        },
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    tour = TestBed.inject(WrTour);
    dir = TestBed.inject(Directionality);
  });

  afterEach(() => {
    tour.stop();
    fixture.destroy();
    delete (Element.prototype as { scrollIntoView?: unknown }).scrollIntoView;
  });

  it('rewrites the open card’s `dir` and turns its gap around', () => {
    tour.start([step('#one')]);
    fixture.detectChanges();
    expect(paneDir()).toBe('ltr');
    // `left` holds the card 12px clear of the target's start edge.
    expect(pane().getAttribute('style')).toContain('translateX(-12px)');

    flipTo('rtl');

    // The CDK mirrors the anchors and not `offsetX`, so an unmirrored -12 would
    // survive the flip and park the card on top of the thing it is explaining.
    expect(paneDir()).toBe('rtl');
    expect(pane().getAttribute('style')).toContain('translateX(12px)');
  });

  it('wires every step, not only the one the tour opened on', () => {
    tour.start([step('#one'), step('#two')]);
    fixture.detectChanges();
    tour.next();
    fixture.detectChanges();

    flipTo('rtl');

    // Each move disposes the step's ref and builds the next, taking the first
    // card's follower with it — the second has to be given one of its own.
    expect([paneDir(), pane().getAttribute('style')?.includes('translateX(12px)')]).toEqual(['rtl', true]);
  });

  it('moves the cut-out with the target when the page mirrors', () => {
    const target = document.querySelector<HTMLElement>('#one')!;
    let left = 100;
    target.getBoundingClientRect = (): DOMRect =>
      ({ left, top: 50, width: 80, height: 20, right: left + 80, bottom: 70, x: left, y: 50 }) as DOMRect;
    tour.start([step('#one')]);
    fixture.detectChanges();
    const spot = document.querySelector<HTMLElement>('.wr-tour__spotlight')!;
    expect(spot.style.left).toBe('94px');

    // The flip moves the target without a scroll or a resize, which were the
    // only two things that re-measured the cut-out.
    left = 600;
    flipTo('rtl');

    expect(spot.style.left).toBe('594px');
  });

  it('leaves nothing following a card that has been torn down', () => {
    tour.start([step('#one')]);
    fixture.detectChanges();
    tour.stop();
    fixture.detectChanges();

    // Not hygiene: `setDirection()` writes through the host element `dispose()`
    // nulls, so a follower outliving its step throws on the next flip — inside
    // change detection, a long way from the tour.
    expect(() => flipTo('rtl')).not.toThrow();
    expect(document.querySelector('.wr-tour-overlay')).toBeNull();
  });
});
