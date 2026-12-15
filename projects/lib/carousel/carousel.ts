/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  type ElementRef,
  PLATFORM_ID,
  ViewEncapsulation,
  afterNextRender,
  computed,
  contentChildren,
  forwardRef,
  effect,
  inject,
  input,
  model,
  signal,
  viewChild,
} from '@angular/core';

import { WrInView } from 'ngwr/directives';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WrPlatform } from 'ngwr/platform';
import { wrCheckStyles } from 'ngwr/utils';

import { WrCarouselSlide } from './carousel-slide';
import { WR_CAROUSEL } from './tokens';
import type { WrCarouselContext } from './types';

/**
 * How far a touch travels before the carousel decides whether it is a swipe or a
 * scroll — the usual touch slop, so a finger's first wobble decides nothing.
 */
const SWIPE_SLOP = 10;

/**
 * Slide carousel. Project `<wr-carousel-slide>` children — the carousel
 * snaps between them with prev/next buttons and optional dots / autoplay.
 *
 * @example
 * ```html
 * <wr-carousel [(active)]="i" autoplay>
 *   <wr-carousel-slide><img src="a.jpg" /></wr-carousel-slide>
 *   <wr-carousel-slide><img src="b.jpg" /></wr-carousel-slide>
 *   <wr-carousel-slide><img src="c.jpg" /></wr-carousel-slide>
 * </wr-carousel>
 * ```
 *
 * @see https://ngwr.dev/reference/components/carousel
 */
@Component({
  selector: 'wr-carousel',
  templateUrl: './carousel.html',
  encapsulation: ViewEncapsulation.None,
  // On the HOST, not the viewport: the arrows and dots are the viewport's siblings, so
  // viewport-scoped listeners let a slide change under a cursor aiming at an arrow.
  // `focusin` / `focusout` are the keyboard half — WCAG 2.2.2 wants a way to stop
  // moving content, and hovering is not one for someone who never uses a mouse.
  host: {
    class: 'wr-carousel',
    '(mouseenter)': 'onHoverIn()',
    '(mouseleave)': 'onHoverOut()',
    '(focusin)': 'onFocusIn()',
    '(focusout)': 'onFocusOut()',
  },
  imports: [WrInView],
  providers: [
    {
      provide: WR_CAROUSEL,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrCarousel),
    },
  ],
})
export class WrCarousel implements WrCarouselContext {
  /** Accessible name of the previous-slide button. Falls back to `carousel.prev`. */
  readonly prevLabel = input<string | null>(null);

  /** Accessible name of the next-slide button. Falls back to `carousel.next`. */
  readonly nextLabel = input<string | null>(null);

  /** Accessible name of the dot group. Falls back to `carousel.pagination`. */
  readonly paginationLabel = input<string | null>(null);

  protected readonly resolvedPrevLabel = useI18nText(this.prevLabel, 'carousel.prev', 'Previous slide');
  protected readonly resolvedNextLabel = useI18nText(this.nextLabel, 'carousel.next', 'Next slide');
  protected readonly resolvedPaginationLabel = useI18nText(
    this.paginationLabel,
    'carousel.pagination',
    'Carousel pagination'
  );

  /** Accessible name of the carousel itself. Falls back to `carousel.label`. */
  readonly ariaLabel = input<string | null>(null);

  protected readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'carousel.label', 'Carousel');

  /**
   * Word a screen reader speaks IN PLACE OF the `group` role. Falls back to
   * `carousel.roledescription`, then `'carousel'`.
   */
  readonly roledescription = input<string | null>(null);

  // Routed for the same reason the name above is: `aria-roledescription` is spoken
  // verbatim, so a static English "carousel" made the viewport announce
  // "Карусель, carousel" with the localized arrows right beside it.
  protected readonly resolvedRoledescription = useI18nText(
    this.roledescription,
    'carousel.roledescription',
    'carousel'
  );

  // The three labels above route through the catalog; this one was a hard-coded
  // English template, so a localized app got two languages in one pagination strip.
  protected readonly slideLabel = useI18nFormatter('carousel.goToSlide', 'Go to slide {{index}}');

  /** Name of the autoplay button while the slides advance. Falls back to `marquee.pause`, "Pause" in English. */
  readonly pauseLabel = input<string | null>(null);

  /** Name of the autoplay button while the slides stand. Falls back to `marquee.play`, "Play" in English. */
  readonly playLabel = input<string | null>(null);

  // The marquee's pair: the same two words on the same kind of button.
  protected readonly resolvedPauseLabel = useI18nText(this.pauseLabel, 'marquee.pause', 'Pause');
  protected readonly resolvedPlayLabel = useI18nText(this.playLabel, 'marquee.play', 'Play');

  private readonly positionText = useI18nFormatter('carousel.position', 'Slide {{current}} of {{total}}');

  /** Active slide index. Two-way bindable. @default 0 */
  readonly active = model(0);

  /** Show prev / next arrow buttons. @default true */
  readonly showArrows = input(true, { transform: coerceBooleanProperty });

  /** Show dot indicators below the slides. @default true */
  readonly showDots = input(true, { transform: coerceBooleanProperty });

  /**
   * Auto-advance slides. Held while the pointer or keyboard focus is inside the
   * carousel and during a swipe. While the reader prefers reduced motion it does
   * not start until they press play. Turn on `pauseButton` to let readers stop
   * it. @default false
   */
  readonly autoplay = input(false, { transform: coerceBooleanProperty });

  /**
   * Draw a pause / play button while `autoplay` is on. WCAG 2.2.2 asks for a way
   * to pause moving content, so turn it on with autoplay. @default false
   */
  readonly pauseButton = input(false, { transform: coerceBooleanProperty });

  /** Autoplay interval (ms). @default 4000 */
  readonly intervalMs = input(4000, {
    transform: (v: unknown): number => Math.max(500, coerceNumberProperty(v, 4000)),
  });

  /** Wrap around at the ends. @default true */
  readonly loop = input(true, { transform: coerceBooleanProperty });

  protected readonly slides = contentChildren(WrCarouselSlide);
  protected readonly count = computed(() => this.slides().length);

  /**
   * Whether an arrow has nowhere to go: only without `loop`, at the matching end.
   * The arrows used to stay enabled there and do nothing — announced, focusable
   * and clickable controls with no effect. Written as `aria-disabled`: a native
   * `disabled` on the button that holds focus drops the focus to `<body>`.
   */
  protected readonly atStart = computed(() => !this.loop() && this.active() <= 0);
  protected readonly atEnd = computed(() => !this.loop() && this.active() >= this.count() - 1);

  /**
   * Where a slide sits in projection order — {@link WrCarouselContext}.
   *
   * Public only because the child injects the parent through `WR_CAROUSEL`;
   * reading `slides()` here is what makes the child's `computed()` re-run when a
   * slide is added or removed.
   */
  indexOf(slide: object): number {
    return this.slides().indexOf(slide as WrCarouselSlide);
  }

  /** Number of slides — {@link WrCarouselContext}. */
  slideCount(): number {
    return this.count();
  }

  /** Live horizontal drag offset (px) during a touch swipe. */
  protected readonly dragX = signal(0);
  protected readonly dragging = signal(false);

  private readonly dir = inject(Directionality, { optional: true });

  /**
   * Reading direction of the track. `Directionality` is root-provided, so this
   * always resolves — `optional` only guards a consumer who has deliberately
   * torn the provider out. It reads the document once at construction; a
   * subtree that overrides the direction does it with the CDK's `Dir`
   * directive, which writes `valueSignal`, so `trackStyle` re-renders instead
   * of leaving the track parked on the old side.
   */
  private readonly isRtl = computed(() => this.dir?.valueSignal() === 'rtl');

  /** CSS transform for the track — the per-slide offset plus any live drag. */
  protected readonly trackStyle = computed(() => {
    // `translateX` is PHYSICAL while the slides are laid out on the inline axis:
    // under `dir="rtl"` the flex track runs right-to-left, so slide 1 sits to the
    // LEFT of slide 0 and reaching it means moving the track the other way. Left
    // unsigned, every RTL carousel translated itself off into blank space.
    const base = (this.isRtl() ? 1 : -1) * this.active() * 100;
    // The drag stays physical on purpose: it is the finger's own displacement,
    // and the track follows the finger in both directions.
    const drag = this.dragX();
    return drag === 0 ? `translateX(${base}%)` : `translateX(calc(${base}% + ${drag}px))`;
  });

  private timer: ReturnType<typeof setInterval> | null = null;

  // Three sources hold the pause and they release independently, so they get a
  // flag each rather than one shared boolean — the same `hovered` / `focusWithin`
  // pair `WrToastHost` keeps. With one flag whichever source released LAST won:
  // moving the pointer off the carousel while focus was still on a link inside it
  // restarted the slides under the focused element, and a `touchend` released a
  // pause it had never taken. Flags, not a counter: `mouseenter`/`mouseleave` and
  // `focusin`/`focusout` each pair exactly once per source, so a count would only
  // add a way to drift out of step.
  private readonly hovered = signal(false);
  private readonly focusWithin = signal(false);
  private readonly paused = computed(() => this.hovered() || this.focusWithin() || this.dragging());

  /**
   * Autoplay is motion the reader did not start, which is exactly what
   * `prefers-reduced-motion` asks a page to drop: the stylesheet already switches
   * slides in place under it, and a panel that still changed every four seconds
   * was the half that stylesheet cannot reach. A signal, so the preference is
   * followed while the page is open, until the reader presses the button: a
   * press is an explicit answer and outranks the preference.
   */
  private readonly platform = inject(WrPlatform);
  private readonly reducedMotion = this.platform.prefersReducedMotion;
  /** `wrInView` stays silent for a host that starts out of view, so a browser that can observe starts at `false`. */
  protected readonly inView = signal(typeof IntersectionObserver === 'undefined');
  private readonly viewport = viewChild.required<ElementRef<HTMLElement>>('viewport');

  /** What the reader last asked of the pause button, `null` until it is pressed. */
  private readonly asked = signal<'play' | 'pause' | null>(null);

  /** Whether autoplay is switched on, holds aside: what the button's name and glyph follow. */
  protected readonly playing = computed(() => {
    const asked = this.asked();
    return this.autoplay() && (asked === null ? !this.reducedMotion() : asked === 'play');
  });

  /** The slides are advancing on their own right now. */
  protected readonly rotating = computed(
    () =>
      this.isBrowser &&
      this.playing() &&
      !this.paused() &&
      this.count() > 1 &&
      this.platform.pageVisible() &&
      this.inView()
  );

  /**
   * Text of the live region: the position after a move the reader made. Empty
   * after an autoplay tick, so the same position can be said again later.
   */
  protected readonly announcement = signal('');

  private readonly destroyRef = inject(DestroyRef);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('carousel');
    effect(() => {
      if (this.timer) clearInterval(this.timer);
      this.timer = null;
      // `isBrowser` first: without it the prerender ran the timer too, doing work
      // nobody will ever see on a slide index that then gets serialized.
      if (!this.rotating()) return;
      const interval = this.intervalMs();
      this.timer = setInterval(() => {
        this.move(this.active() + 1);
        this.announcement.set('');
      }, interval);
    });

    // `active` is a plain `model`, so `[(active)]` and a shrinking slide list both
    // write into it unchecked — a filtered list left it pointing past the end,
    // translating the track into blank space with no dot lit.
    effect(() => {
      const max = this.count() - 1;
      if (max < 0) return;
      const current = this.active();
      // NaN and a fraction from the host are repaired here: `Math.min` and `Math.max` keep NaN.
      const clamped = Number.isFinite(current) ? Math.min(Math.max(0, Math.floor(current)), max) : 0;
      if (clamped !== current) this.active.set(clamped);
    });

    // Passive, so the browser never waits on the handlers to scroll: none of them calls `preventDefault`.
    afterNextRender(() => {
      const viewport = this.viewport().nativeElement;
      const stop = new AbortController();
      viewport.addEventListener('touchstart', event => this.onSwipeStart(event), {
        passive: true,
        signal: stop.signal,
      });
      viewport.addEventListener('touchmove', event => this.onSwipeMove(event), { passive: true, signal: stop.signal });
      this.destroyRef.onDestroy(() => stop.abort());
    });

    this.destroyRef.onDestroy(() => {
      if (this.timer) clearInterval(this.timer);
    });
  }

  protected onHoverIn(): void {
    this.hovered.set(true);
  }

  protected onHoverOut(): void {
    this.hovered.set(false);
  }

  protected onFocusIn(): void {
    this.focusWithin.set(true);
  }

  protected onFocusOut(): void {
    this.focusWithin.set(false);
  }

  /**
   * The pause button. Play also lets go of the hover and focus holds in force:
   * the press came from inside the carousel, so they would keep the slides still
   * after the reader asked for them to move. Each hold comes back with the next
   * `focusin` or `mouseenter`.
   */
  protected toggleAutoplay(): void {
    if (this.playing()) {
      this.asked.set('pause');
      return;
    }
    this.asked.set('play');
    this.hovered.set(false);
    this.focusWithin.set(false);
  }

  // Imperative

  /** Show a slide, and announce its position: an autoplay tick is the only silent move. */
  goTo(index: number): void {
    const before = this.active();
    this.move(index);
    const current = this.active();
    if (current !== before) this.announcement.set(this.positionText({ current: current + 1, total: this.count() }));
  }

  private move(index: number): void {
    const max = this.count() - 1;
    if (max < 0) return;
    if (this.loop()) {
      const next = ((index % this.count()) + this.count()) % this.count();
      this.active.set(next);
    } else {
      this.active.set(Math.min(Math.max(0, index), max));
    }
  }

  next(): void {
    this.goTo(this.active() + 1);
  }

  prev(): void {
    this.goTo(this.active() - 1);
  }

  // Swipe navigation — the track follows the finger; releasing past ~20% of the
  // viewport advances a slide, otherwise snaps back. Which way that is follows
  // the reading direction: dragging toward the inline start (left in LTR, right
  // in RTL) pulls the next slide into view.

  private swipeStartX = 0;
  private swipeStartY = 0;

  /**
   * Which way the finger is going, decided once it has moved {@link SWIPE_SLOP}
   * px: `'x'` is a swipe, `'y'` a page scroll that happened to start on a slide.
   * Without the lock every vertical scroll that drifted sideways dragged the
   * track along and, past 20% of the width, changed the slide under it.
   */
  private swipeAxis: 'x' | 'y' | null = null;

  protected onSwipeStart(event: TouchEvent): void {
    const touch = event.touches[0];
    if (!touch) return;
    this.swipeStartX = touch.clientX;
    this.swipeStartY = touch.clientY;
    this.swipeAxis = null;
    this.dragging.set(true); // holds autoplay on its own — `paused` reads it
  }

  protected onSwipeMove(event: TouchEvent): void {
    if (!this.dragging()) return;
    const touch = event.touches[0];
    if (!touch) return;
    const dx = touch.clientX - this.swipeStartX;
    const dy = touch.clientY - this.swipeStartY;
    if (this.swipeAxis === null) {
      if (Math.abs(dx) < SWIPE_SLOP && Math.abs(dy) < SWIPE_SLOP) return;
      this.swipeAxis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (this.swipeAxis === 'x') this.dragX.set(dx);
  }

  /** The browser took the touch over (a scroll, a system gesture): drop the drag, never navigate. */
  protected onSwipeCancel(): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    this.swipeAxis = null;
    this.dragX.set(0);
  }

  protected onSwipeEnd(event: TouchEvent, viewport: HTMLElement): void {
    if (!this.dragging()) return;
    this.dragging.set(false);
    const dx = this.swipeAxis === 'x' ? this.dragX() : 0;
    this.swipeAxis = null;
    this.dragX.set(0);
    const threshold = (viewport.offsetWidth || 0) * 0.2;
    // `dx` is a physical delta. The next slide sits to the physical RIGHT in LTR
    // and to the LEFT in RTL, so the drag that pulls it into view — and with it
    // the sign that advances — turns around with the direction. The buttons keep
    // their semantics either way; only the gesture is physical.
    const advance = this.isRtl() ? dx >= threshold : dx <= -threshold;
    const retreat = this.isRtl() ? dx <= -threshold : dx >= threshold;
    if (advance) this.next();
    else if (retreat) this.prev();
  }
}
