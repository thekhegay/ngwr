/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type ConfigurableFocusTrap, ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { type ConnectedPosition, type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { Location, isPlatformBrowser } from '@angular/common';
import {
  DOCUMENT,
  DestroyRef,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  Service,
  computed,
  inject,
  signal,
} from '@angular/core';

import { WR_OVERLAY, type WrOverlayAutoFocus, wrFocusOverlay, wrFollowDirection, wrMirrorOffsets } from 'ngwr/overlay';
import { wrIsComposing, wrRestoreFocus, wrToClassList, wrWatchNavigation } from 'ngwr/utils';

import { WR_TOUR_STEP, WrTourPopup } from './tour-popup';
import type { WrTourOptions, WrTourPlacement, WrTourStep } from './types';

/** Fallback order per preferred side — the opposite side first, then the sides. */
const FALLBACKS: Record<WrTourPlacement, readonly WrTourPlacement[]> = {
  bottom: ['bottom', 'top', 'right', 'left'],
  top: ['top', 'bottom', 'right', 'left'],
  left: ['left', 'right', 'bottom', 'top'],
  right: ['right', 'left', 'bottom', 'top'],
};

const CONNECTED: Record<
  WrTourPlacement,
  {
    originX: 'start' | 'center' | 'end';
    originY: 'top' | 'center' | 'bottom';
    overlayX: 'start' | 'center' | 'end';
    overlayY: 'top' | 'center' | 'bottom';
  }
> = {
  bottom: { originX: 'center', originY: 'bottom', overlayX: 'center', overlayY: 'top' },
  top: { originX: 'center', originY: 'top', overlayX: 'center', overlayY: 'bottom' },
  left: { originX: 'start', originY: 'center', overlayX: 'end', overlayY: 'center' },
  right: { originX: 'end', originY: 'center', overlayX: 'start', overlayY: 'center' },
};

/**
 * Guided product tour: a spotlight over one element at a time plus a popup
 * explaining it.
 *
 * Steps are data, not markup — call `start()` with an array and the service owns
 * the overlay, the cut-out, focus and the keyboard. A step whose target is not
 * on the page is skipped rather than shown floating, so a tour survives a
 * feature being hidden behind a flag or a permission.
 *
 * @example
 * ```ts
 * private readonly tour = inject(WrTour);
 *
 * showMeAround(): void {
 *   this.tour.start([
 *     { target: '[data-tour="search"]', title: 'Search', content: 'Find anything by name.' },
 *     { target: '[data-tour="filters"]', content: 'Narrow the list down.', placement: 'right' },
 *   ]);
 * }
 * ```
 *
 * @see https://ngwr.dev/reference/services/tour
 */
@Service()
export class WrTour {
  private readonly overlay = inject(WR_OVERLAY);
  private readonly dir = inject(Directionality, { optional: true });
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly injector = inject(EnvironmentInjector);
  private readonly focusTrapFactory = inject(ConfigurableFocusTrapFactory);
  private readonly document = inject(DOCUMENT);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly location = inject(Location);

  private readonly steps = signal<readonly WrTourStep[]>([]);
  private readonly cursor = signal(-1);

  private overlayRef: OverlayRef | null = null;
  private focusTrap: ConfigurableFocusTrap | null = null;
  private spotlight: HTMLElement | null = null;
  private detachKeydown: (() => void) | null = null;
  private detachReposition: (() => void) | null = null;
  private restoreFocus: HTMLElement | null = null;
  private autoFocus: WrOverlayAutoFocus = 'dialog';
  /** `focusNext` for the card, see {@link WrTourController}. */
  readonly focusNext = (): boolean => this.autoFocus === 'first-tabbable';
  private stopWatchingUrl: (() => void) | null = null;

  /** Whether a tour is running. */
  readonly active = computed(() => this.cursor() >= 0);

  /** Zero-based index of the current step, `-1` when idle. */
  readonly index = computed(() => this.cursor());

  /** How many steps this tour has. */
  readonly total = computed(() => this.steps().length);

  /** The step being shown, or `null` when idle. */
  readonly step = computed<WrTourStep | null>(() => this.steps()[this.cursor()] ?? null);

  // Whether any step AFTER the current one can actually be shown. Settled once per
  // move, in `goTo`, because reachability is a DOM question and not a signal.
  private readonly noStepAfter = signal(false);

  // The same question looking the other way. Settled in `goTo` for the same reason.
  //
  // `true` at rest, and the asymmetry with `noStepAfter` is deliberate: with no
  // tour running there is no step, so both questions are vacuous, and the pair
  // is set to whatever keeps a naive template honest. `@if (!tour.isFirst())`
  // around a Back button is the obvious way to write it, and at `false` that
  // button appears with no tour on screen.
  private readonly noStepBefore = signal(true);

  /**
   * Whether this is the last step the user will see. Not `index() === total() - 1`:
   * a trailing step whose target is missing is skipped, so comparing against the
   * raw count left the primary button reading "Next" on the final card and then
   * ending the tour when it was pressed. `false` while no tour is running.
   */
  readonly isLast = computed(() => this.noStepAfter());

  /**
   * Whether this is the first step the user will see. Not `index() === 0`, for the
   * mirror of the reason above: a LEADING step whose target is missing is skipped,
   * so the tour opens on a later index and the raw one put a Back button on the
   * first card — one that did nothing at all, because `prev()` walks off the start
   * and returns without moving. `true` while no tour is running — see the signal
   * it reads.
   */
  readonly isFirst = computed(() => this.noStepBefore());

  constructor() {
    // Everything this service owns lives OUTSIDE its own injector: a CDK overlay, a
    // div appended to `document.body`, a document keydown listener and two window
    // listeners. Nothing removes them when the injector goes, so a tour running at
    // teardown left its cut-out on the page.
    inject(DestroyRef).onDestroy(() => this.stop());
  }

  /**
   * Begin a tour. Restarts if one is already running. A no-op under SSR — a
   * tour is a client-side affordance and there is nothing to spotlight on the
   * server.
   */
  start(steps: readonly WrTourStep[], options: WrTourOptions = {}): void {
    if (!this.isBrowser || steps.length === 0) return;
    this.stop();
    this.steps.set(steps);
    this.autoFocus = options.autoFocus ?? 'dialog';
    this.restoreFocus = this.document.activeElement as HTMLElement | null;
    // A tour belongs to the page it was started on, the way `WrDialog` and
    // `WrDrawerManager` tie a modal to its URL. Nothing ended it on navigation,
    // so following a link mid-tour left the card pointing at an element the
    // router had just removed — the cut-out collapsed to a 12px box at the
    // corner, its 9999px shadow dimming the whole new page, and focus trapped in
    // a card about the page the user had left. `onUrlChange` rather than
    // `subscribe()`, which hears popstate alone and misses `router.navigate()`.
    const onNavigation = options.closeOnNavigation ?? true;
    if (onNavigation !== false) {
      this.stopWatchingUrl = wrWatchNavigation(this.location, onNavigation, () => this.stop());
    }
    this.goTo(0, 1);
  }

  /** Advance; finishes the tour past the last step. */
  next(): void {
    this.goTo(this.cursor() + 1, 1);
  }

  /** Go back; stays put on the first step. */
  prev(): void {
    this.goTo(this.cursor() - 1, -1);
  }

  /** End the tour and return focus where it was. */
  stop(): void {
    // Unhooked a microtask late, as `WrDialog` does: `Location` notifies with a
    // `forEach`, and unregistering from inside that notification splices the
    // array it is walking, which would skip the listener after ours.
    const unwatch = this.stopWatchingUrl;
    this.stopWatchingUrl = null;
    if (unwatch) queueMicrotask(unwatch);
    this.teardownStep();
    this.steps.set([]);
    this.cursor.set(-1);
    // Back to their resting answers. Without this a finished tour left both
    // holding whatever its last step said, so `isFirst` and `isLast` were the
    // only two signals here that still described a tour that had ended — while
    // `active`, `index`, `total` and `step` all reported idle.
    this.noStepAfter.set(false);
    this.noStepBefore.set(true);
    if (this.restoreFocus && typeof this.restoreFocus.focus === 'function') wrRestoreFocus(this.restoreFocus);
    this.restoreFocus = null;
  }

  /**
   * Move to `index`, skipping steps whose target is not in the DOM. `direction`
   * says which way to keep skipping, so a missing step never traps the tour
   * between two dead ends.
   */
  private goTo(index: number, direction: 1 | -1): void {
    const steps = this.steps();
    let i = index;
    while (i >= 0 && i < steps.length && this.resolve(steps[i]) === null) i += direction;

    if (i < 0) {
      // Ran off the start while going back — stay where we were.
      return;
    }
    if (i >= steps.length) {
      this.stop();
      return;
    }

    // Focus inside the card that is about to go stays in the tour: the next card
    // takes it, whatever `autoFocus` says about a card opening.
    const active = this.document.activeElement;
    const hadFocus = !!active && !!this.overlayRef?.overlayElement.contains(active);
    this.teardownStep();
    this.cursor.set(i);
    this.noStepAfter.set(!this.anyResolvableAfter(i));
    this.noStepBefore.set(!this.anyResolvableBefore(i));
    this.openStep(steps[i], hadFocus);
  }

  /** Whether the tour has a step past `index` that can actually be shown. */
  private anyResolvableAfter(index: number): boolean {
    const steps = this.steps();
    for (let i = index + 1; i < steps.length; i += 1) {
      if (this.resolve(steps[i]) !== null) return true;
    }
    return false;
  }

  /** Whether the tour has a step before `index` that can actually be shown. */
  private anyResolvableBefore(index: number): boolean {
    const steps = this.steps();
    for (let i = index - 1; i >= 0; i -= 1) {
      if (this.resolve(steps[i]) !== null) return true;
    }
    return false;
  }

  private resolve(step: WrTourStep): HTMLElement | null {
    const target =
      typeof step.target === 'string' ? this.document.querySelector<HTMLElement>(step.target) : step.target;
    return target?.isConnected && this.isRendered(target) ? target : null;
  }

  /** A target under `display: none`, `[hidden]` or a closed region has no box to light up. */
  private isRendered(target: HTMLElement): boolean {
    return typeof target.checkVisibility === 'function' ? target.checkVisibility() : true;
  }

  private openStep(step: WrTourStep, hadFocus: boolean): void {
    const target = this.resolve(step);
    if (!target) return;

    const reduced = this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    target.scrollIntoView({ block: 'center', inline: 'nearest', behavior: reduced ? 'instant' : 'smooth' });

    // The cut-out is a bare element sized to the target with an enormous spread
    // shadow: everything outside it dims, the target itself stays untouched.
    // Cheaper and far more robust than a clip-path polygon, and it needs no
    // recompute when the page reflows beyond moving the box.
    const spotlight = this.document.createElement('div');
    spotlight.className = 'wr-tour__spotlight';
    spotlight.setAttribute('aria-hidden', 'true');
    this.document.body.appendChild(spotlight);
    // Into the top layer, where a dialog or a drawer holding the target is. It is
    // promoted before the card's overlay is created, so the card stays above it.
    // Set here and not in a template: a `popover` attribute hides the element
    // until it is shown, which a browser without the API never does.
    if (typeof spotlight.showPopover === 'function') {
      spotlight.setAttribute('popover', 'manual');
      spotlight.showPopover();
    }
    this.spotlight = spotlight;
    this.placeSpotlight(target);

    const placement = step.placement ?? 'bottom';
    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(target)
      .withPositions(this.stepPositions(placement, this.isRtl()))
      .withPush(true);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.scrollStrategies.reposition(),
      panelClass: wrToClassList('wr-tour-overlay', step.panelClass),
    });

    // The CDK read the direction once, just now. A tour is long-lived by nature
    // — a step can sit on screen while the user changes a language setting — and
    // without this the card keeps the direction the step opened in, with the
    // 12px gap that held it clear of the spotlight now pointing into it.
    // Per step, because every move disposes this ref and builds the next.
    //
    // The cut-out moves with it. The target itself changes place when the page
    // mirrors, and the spotlight is re-measured only on scroll and resize, so a
    // flip left it highlighting empty space while the card, re-placed by the CDK,
    // pointed at the target sitting under the dim. The flip has already been laid
    // out by the time this runs — the CDK measures the same element right after.
    wrFollowDirection(this.overlayRef, this.dir, this.injector, direction => {
      positionStrategy.withPositions(this.stepPositions(placement, direction === 'rtl'));
      this.placeSpotlight(target);
    });

    const portal = new ComponentPortal(
      WrTourPopup,
      null,
      Injector.create({ parent: this.injector, providers: [{ provide: WR_TOUR_STEP, useValue: this }] })
    );
    const ref = this.overlayRef.attach(portal);

    // Kept on the instance, not in a local: a trap registers with CDK's
    // `FocusTrapManager` and installs a capture-phase document focus listener, so an
    // undestroyed one leaks per STEP and every tour left a stack of them behind.
    const card = ref.location.nativeElement as HTMLElement;
    this.focusTrap = this.focusTrapFactory.create(card);
    // Onto Next only when asked. Otherwise the card itself takes focus, so the
    // keyboard is in the tour and no button is lit; under `false` only when the
    // card before it held focus, which would otherwise fall to `<body>`.
    wrFocusOverlay(
      card,
      this.focusTrap,
      this.autoFocus === false && hadFocus ? 'dialog' : this.autoFocus,
      this.injector
    );

    const onKey = (event: KeyboardEvent): void => {
      // The listener is on the document, so a step shown over a dialog would see the
      // Escape that dialog just handled and close the tour too.
      if (event.key === 'Escape' && !event.defaultPrevented && !wrIsComposing(event)) {
        event.preventDefault();
        this.stop();
      }
    };
    this.document.addEventListener('keydown', onKey);
    this.detachKeydown = () => this.document.removeEventListener('keydown', onKey);

    const reposition = (): void => this.placeSpotlight(target);
    window.addEventListener('scroll', reposition, true);
    window.addEventListener('resize', reposition);
    this.detachReposition = () => {
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    };
  }

  /**
   * The card's fallback table for one placement, with its inline offsets already
   * mirrored. Built per call rather than per step: the direction can change while
   * the step is on screen, and a table is what has to be rebuilt when it does.
   */
  private stepPositions(placement: WrTourPlacement, isRtl: boolean): ConnectedPosition[] {
    return wrMirrorOffsets(
      FALLBACKS[placement].map(side => ({
        ...CONNECTED[side],
        offsetY: side === 'bottom' ? 12 : side === 'top' ? -12 : 0,
        offsetX: side === 'right' ? 12 : side === 'left' ? -12 : 0,
      })),
      isRtl
    );
  }

  private placeSpotlight(target: HTMLElement): void {
    const el = this.spotlight;
    if (!el) return;
    // The target left the page while its step was shown. Its selector may match a
    // new element, so the step is resolved again, and skipped only without one.
    if (!target.isConnected || !this.isRendered(target)) {
      this.goTo(this.cursor(), 1);
      return;
    }
    const r = target.getBoundingClientRect();
    const pad = 6;
    el.style.top = `${r.top - pad}px`;
    el.style.left = `${r.left - pad}px`;
    el.style.width = `${r.width + pad * 2}px`;
    el.style.height = `${r.height + pad * 2}px`;
  }

  private teardownStep(): void {
    this.focusTrap?.destroy();
    this.focusTrap = null;
    this.detachKeydown?.();
    this.detachKeydown = null;
    this.detachReposition?.();
    this.detachReposition = null;
    this.overlayRef?.dispose();
    this.overlayRef = null;
    this.spotlight?.remove();
    this.spotlight = null;
  }

  /**
   * Whether the app reads right-to-left.
   *
   * Optional inject: `Directionality` is root-provided, so this is never null in
   * an app — but a bare `TestBed` that provides nothing should still get a
   * component that works, and defaulting to LTR is the honest fallback.
   */
  private isRtl(): boolean {
    return this.dir?.value === 'rtl';
  }
}
