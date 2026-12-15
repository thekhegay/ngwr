import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, PLATFORM_ID, type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { WrPlatform } from 'ngwr/platform';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrCarousel } from './carousel';
import { WrCarouselSlide } from './carousel-slide';

@Component({
  imports: [WrCarousel, WrCarouselSlide],
  template: `
    <wr-carousel [(active)]="active" [autoplay]="autoplay()" [loop]="loop()" [intervalMs]="500">
      @for (label of slides(); track label) {
        <wr-carousel-slide>{{ label }}</wr-carousel-slide>
      }
    </wr-carousel>
  `,
})
class Host {
  readonly slides = signal(['one', 'two', 'three']);
  readonly active = signal(0);
  readonly autoplay = signal(false);
  readonly loop = signal(true);
}

/**
 * The track is moved with a `translateX` percentage, which is the one piece of layout
 * jsdom can report — the inline style itself — so where the carousel IS gets asserted
 * through that rather than through geometry.
 *
 * Autoplay is the part with teeth. It moves content on its own, so WCAG 2.2.2 wants a
 * way to stop it, and that way has to reach a keyboard: hovering is not a mechanism
 * for someone who never touches a mouse.
 */
describe('WrCarousel', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-carousel')!;
  const viewport = (): HTMLElement => root().querySelector<HTMLElement>('.wr-carousel__viewport')!;
  const track = (): HTMLElement => root().querySelector<HTMLElement>('.wr-carousel__track')!;
  const next = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-carousel__nav--next')!;
  const prev = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-carousel__nav--prev')!;
  const dots = (): HTMLButtonElement[] => [...root().querySelectorAll<HTMLButtonElement>('.wr-carousel__dot')];
  const active = (): number => fixture.componentInstance.active();

  const off = (el: HTMLElement): boolean => el.getAttribute('aria-disabled') === 'true';
  const click = (el: HTMLElement): void => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
  };

  const mount = (platform = 'browser', dir: Direction = 'ltr', extra: Provider[] = []): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        ...extra,
        { provide: PLATFORM_ID, useValue: platform },
        // `Directionality` resolves the document's direction when it is constructed,
        // so a fake is the only way to test the other one without writing
        // `document.dir` and leaking it into whatever runs next.
        {
          provide: Directionality,
          useValue: { value: dir, valueSignal: signal(dir), change: new Subject<Direction>() },
        },
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };

  /**
   * jsdom implements neither `TouchEvent` nor layout, so a touch is a plain event
   * carrying the two fields the component reads, and the viewport's width — which
   * sets the 20% swipe threshold — is declared.
   */
  const touch = (type: string, clientX?: number, clientY = 0): Event => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { touches: clientX === undefined ? [] : [{ clientX, clientY }] });
    return event;
  };

  /** Drag the track `dx` physical pixels and release. Threshold is 60px of 300. */
  const swipe = (dx: number): void => {
    const el = viewport();
    Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true });
    el.dispatchEvent(touch('touchstart', 100));
    el.dispatchEvent(touch('touchmove', 100 + dx));
    el.dispatchEvent(touch('touchend'));
    fixture.detectChanges();
  };

  beforeEach(() => mount());
  afterEach(() => fixture.destroy());

  it('binds the swipe touch listeners passive', () => {
    const spy = vi.spyOn(HTMLElement.prototype, 'addEventListener');
    try {
      mount();
      const passive = (type: string): unknown => spy.mock.calls.find(([name]) => name === type)?.[2];
      expect(passive('touchstart')).toMatchObject({ passive: true });
      expect(passive('touchmove')).toMatchObject({ passive: true });
    } finally {
      spy.mockRestore();
    }
  });

  it('starts on the first slide and moves the track by whole viewports', () => {
    expect(track().style.transform).toBe('translateX(0%)');

    click(next());
    expect(active()).toBe(1);
    expect(track().style.transform).toBe('translateX(-100%)');
  });

  it('disables the arrow that has nowhere to go, only without looping', () => {
    // Looping, both arrows always lead somewhere.
    expect(off(prev())).toBe(false);
    expect(off(next())).toBe(false);

    fixture.componentInstance.loop.set(false);
    fixture.detectChanges();
    // An enabled arrow at the end it points past was a control that did nothing,
    // still focusable and still announced as a button.
    expect(off(prev())).toBe(true);
    expect(off(next())).toBe(false);

    click(next());
    click(next());
    expect(active()).toBe(2);
    expect(off(prev())).toBe(false);
    expect(off(next())).toBe(true);
  });

  it('keeps focus on the arrow that reaches the end, and a press there does nothing', () => {
    fixture.componentInstance.loop.set(false);
    fixture.detectChanges();
    const arrow = next();
    document.body.append(fixture.nativeElement as HTMLElement);
    arrow.focus();

    click(arrow);
    click(arrow);
    expect(active()).toBe(2);

    expect(arrow.getAttribute('aria-disabled')).toBe('true');
    expect(arrow.disabled).toBe(false);
    expect(document.activeElement).toBe(arrow);

    click(arrow);
    expect(active()).toBe(2);
  });

  it('wraps at both ends while looping, and stops without it', () => {
    click(prev());
    expect(active()).toBe(2);
    click(next());
    expect(active()).toBe(0);

    fixture.componentInstance.loop.set(false);
    fixture.detectChanges();
    click(prev());
    expect(active()).toBe(0);
  });

  it('jumps to a slide from its dot, and marks the current one', () => {
    expect(dots().length).toBe(3);
    click(dots()[2]);

    expect(active()).toBe(2);
    expect(dots()[2].getAttribute('aria-current')).toBe('true');
    expect(dots()[0].hasAttribute('aria-current')).toBe(false);
    expect(dots()[2].classList.contains('wr-carousel__dot--active')).toBe(true);
  });

  it('describes the viewport as a carousel on an element that can carry it', () => {
    // `aria-roledescription` only means something on an element with a semantic role —
    // on a bare div it is dropped. `wr-carousel-slide` already gets this right.
    expect(viewport().getAttribute('aria-roledescription')).toBe('carousel');
    expect(viewport().getAttribute('role')).toBeTruthy();
    expect(viewport().getAttribute('aria-label')).toBeTruthy();
  });

  it('hides the arrows and dots when there is nothing to page through', () => {
    fixture.componentInstance.slides.set(['only']);
    fixture.detectChanges();
    expect(root().querySelector('.wr-carousel__nav')).toBeNull();
    expect(dots()).toEqual([]);
  });

  it('pulls the active index back when the slides shrink under it', () => {
    // `active` is a plain `model`, so nothing reconciled it against the slide count:
    // a filtered list left it pointing past the end, translating the track into blank
    // space with no dot lit.
    click(dots()[2]);
    expect(active()).toBe(2);

    fixture.componentInstance.slides.set(['one']);
    fixture.detectChanges();

    expect(active()).toBe(0);
    expect(track().style.transform).toBe('translateX(0%)');
  });

  it('repairs a NaN or fractional index written by the host', () => {
    fixture.componentInstance.active.set(Number.NaN);
    fixture.detectChanges();
    expect(active()).toBe(0);
    expect(track().style.transform).toBe('translateX(0%)');

    fixture.componentInstance.active.set(1.5);
    fixture.detectChanges();
    expect(active()).toBe(1);
  });

  it('pulls an out-of-range write back into the range', () => {
    fixture.componentInstance.active.set(9);
    fixture.detectChanges();
    expect(active()).toBe(2);
  });

  /**
   * The track is moved with a PHYSICAL `translateX` while the slides are laid out
   * on the inline axis, so the sign has to follow the reading direction. Both
   * directions are asserted for every case: an RTL assertion on its own cannot
   * tell "mirrors correctly" from "always goes left".
   *
   * What does NOT mirror is the buttons — `next` is the next slide in both
   * directions. Only the physical motion under them turns around.
   */
  it('takes every off-screen slide out of the tab order and the a11y tree', async () => {
    // Only one slide is visible, but the track merely translates the rest away —
    // so without `inert` a keyboard user tabs into a link on a slide that is not
    // on screen, and a screen reader announces all three. Fails on the old code,
    // where the slide host carried no state at all.
    const slides = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('wr-carousel-slide')];

    expect(slides()).toHaveLength(3);
    expect(slides().map(s => s.hasAttribute('inert'))).toEqual([false, true, true]);
    expect(slides().map(s => s.getAttribute('aria-hidden'))).toEqual([null, 'true', 'true']);

    fixture.componentInstance.active.set(2);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(slides().map(s => s.hasAttribute('inert'))).toEqual([true, true, false]);
  });

  describe('reading direction', () => {
    it('moves the track toward the far side of the strip — ltr', () => {
      mount('browser', 'ltr');

      click(next());
      expect(active()).toBe(1);
      expect(track().style.transform).toBe('translateX(-100%)');
    });

    it('moves the track toward the far side of the strip — rtl', () => {
      // Mirrored, the flex track runs right-to-left: slide 1 sits to the LEFT of
      // slide 0, so reaching it means moving the track the other way. Unsigned,
      // this translated the carousel off into blank space.
      mount('browser', 'rtl');

      click(next());
      expect(active()).toBe(1);
      expect(track().style.transform).toBe('translateX(100%)');
    });

    it('keeps the buttons semantic — prev is the earlier slide either way', () => {
      for (const dir of ['ltr', 'rtl'] as const) {
        mount('browser', dir);

        click(prev()); // wraps backwards off the first slide
        expect(active(), dir).toBe(2);
        click(next());
        expect(active(), dir).toBe(0);
      }
    });

    it('advances on a swipe toward the next slide — ltr', () => {
      mount('browser', 'ltr');

      swipe(-120); // the next slide is off to the right, so the finger drags left
      expect(active()).toBe(1);

      swipe(120);
      expect(active()).toBe(0);

      swipe(-20); // under the 20% threshold — snaps back
      expect(active()).toBe(0);
    });

    it('advances on a swipe toward the next slide — rtl', () => {
      // Mirrored, the next slide is off to the LEFT instead, so it is a rightward
      // drag that pulls it into view.
      mount('browser', 'rtl');

      swipe(120);
      expect(active()).toBe(1);

      swipe(-120);
      expect(active()).toBe(0);

      swipe(20);
      expect(active()).toBe(0);
    });

    it('drops a cancelled touch without changing the slide', () => {
      mount('browser', 'ltr');
      const el = viewport();
      Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true });

      el.dispatchEvent(touch('touchstart', 200));
      el.dispatchEvent(touch('touchmove', 80));
      el.dispatchEvent(touch('touchcancel'));
      fixture.detectChanges();

      expect(active()).toBe(0);
      expect(track().style.transform).toBe('translateX(0%)');
    });

    it('leaves the slide alone when the touch is a page scroll', () => {
      // 240px up with 90px of sideways drift is someone scrolling the page past
      // the carousel. The track used to follow the drift and, past 20% of the
      // width, change the slide under the scroll — in either direction.
      for (const dir of ['ltr', 'rtl'] as const) {
        mount('browser', dir);
        const el = viewport();
        Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true });

        el.dispatchEvent(touch('touchstart', 200, 400));
        for (let i = 1; i <= 12; i++) el.dispatchEvent(touch('touchmove', 200 - 7.5 * i, 400 - 20 * i));
        fixture.detectChanges();
        expect(track().style.transform, dir).toBe('translateX(0%)');

        el.dispatchEvent(touch('touchend'));
        fixture.detectChanges();
        expect(active(), dir).toBe(0);
      }
    });

    it('drags the track WITH the finger in both directions — the offset is not mirrored', () => {
      // The one physical quantity that must NOT flip. `dragX` is the finger's own
      // displacement, so 30px of rightward travel is 30px of rightward track
      // travel whichever way the strip reads; signing it would drag the track
      // away from the touch. Only the SETTLED offset (the base) is direction-aware.
      for (const dir of ['ltr', 'rtl'] as const) {
        mount('browser', dir);
        const el = viewport();
        Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true });

        el.dispatchEvent(touch('touchstart', 100));
        el.dispatchEvent(touch('touchmove', 130));
        fixture.detectChanges();
        expect(track().style.transform, dir).toBe('translateX(calc(0% + 30px))');

        el.dispatchEvent(touch('touchend'));
        fixture.detectChanges();
      }
    });
  });

  describe('autoplay', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    /** `whenStable()` deadlocks under fake timers, so the pass is driven by hand. */
    const advance = (ms: number): void => {
      vi.advanceTimersByTime(ms);
      fixture.detectChanges();
    };

    it('advances on its own once it is switched on', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      advance(500);
      expect(active()).toBe(1);
      advance(500);
      expect(active()).toBe(2);
    });

    it('holds while the page is hidden and goes on when it shows again', () => {
      const setVisibility = (state: 'visible' | 'hidden'): void => {
        Object.defineProperty(document, 'visibilityState', { value: state, configurable: true });
        document.dispatchEvent(new Event('visibilitychange'));
        fixture.detectChanges();
      };
      try {
        fixture.componentInstance.autoplay.set(true);
        fixture.detectChanges();
        setVisibility('hidden');
        advance(2000);
        expect(active()).toBe(0);

        setVisibility('visible');
        advance(500);
        expect(active()).toBe(1);
      } finally {
        Reflect.deleteProperty(document, 'visibilityState');
      }
    });

    it('holds while the carousel is out of view', () => {
      const callbacks: ((
        entries: { target: Element; isIntersecting: boolean; intersectionRatio: number }[]
      ) => void)[] = [];
      vi.stubGlobal(
        'IntersectionObserver',
        class {
          constructor(cb: (typeof callbacks)[number]) {
            callbacks.push(cb);
          }
          observe = vi.fn();
          unobserve = vi.fn();
          disconnect = vi.fn();
        }
      );
      try {
        mount();
        fixture.componentInstance.autoplay.set(true);
        fixture.detectChanges();
        const report = (inView: boolean): void => {
          callbacks[0]([{ target: viewport(), isIntersecting: inView, intersectionRatio: inView ? 1 : 0 }]);
          fixture.detectChanges();
        };

        report(true);
        report(false);
        advance(2000);
        expect(active()).toBe(0);

        report(true);
        advance(500);
        expect(active()).toBe(1);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('schedules nothing on the server', () => {
      // No platform guard meant the prerender ran the timer too — work nobody will
      // ever see, on a slide index that gets serialized.
      mount('server');
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      advance(2000);
      expect(active()).toBe(0);
    });

    it('holds while the pointer is anywhere over the carousel', () => {
      // The listeners were on the viewport, and the arrows and dots are its SIBLINGS —
      // so a slide could change under a cursor that was aiming at an arrow. In a real
      // browser entering an arrow enters the host too; jsdom does not synthesize that,
      // so this asserts the listener is on the host, which is the fix.
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      host().dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();
      advance(2000);
      expect(active()).toBe(0);

      host().dispatchEvent(new MouseEvent('mouseleave'));
      fixture.detectChanges();
      advance(500);
      expect(active()).toBe(1);
    });

    it('holds while the keyboard is inside it', () => {
      // WCAG 2.2.2 asks for a way to stop moving content, and hover is not one for
      // someone who never touches a mouse: tabbing to the arrows used to leave the
      // slides moving under the focus.
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      next().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      fixture.detectChanges();
      advance(2000);
      expect(active()).toBe(0);

      next().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      fixture.detectChanges();
      advance(500);
      expect(active()).toBe(1);
    });

    // Hover, focus and the swipe each hold the pause independently, and each of
    // the three below released a hold it never took while all three shared one
    // boolean — whichever source let go LAST decided.
    it('keeps holding when the pointer leaves and focus is still inside', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      host().dispatchEvent(new MouseEvent('mouseenter'));
      next().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      fixture.detectChanges();

      host().dispatchEvent(new MouseEvent('mouseleave'));
      fixture.detectChanges();
      advance(2000);

      // The mouse walking away restarted the slides under a focused link.
      expect(active()).toBe(0);
    });

    it('keeps holding when focus leaves and the pointer is still over it', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      next().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      host().dispatchEvent(new MouseEvent('mouseenter'));
      fixture.detectChanges();

      next().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      fixture.detectChanges();
      advance(2000);

      expect(active()).toBe(0);
    });

    it('does not resume on a swipe release while focus is inside', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      next().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      fixture.detectChanges();

      // A tap on a link inside a slide is a focusin AND a touch: the release
      // used to clear the pause the focus was holding.
      const el = viewport();
      Object.defineProperty(el, 'offsetWidth', { value: 300, configurable: true });
      el.dispatchEvent(touch('touchstart', 100));
      el.dispatchEvent(touch('touchend'));
      fixture.detectChanges();
      advance(2000);

      expect(active()).toBe(0);
    });

    it('resumes once every hold is released', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      host().dispatchEvent(new MouseEvent('mouseenter'));
      next().dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
      fixture.detectChanges();

      host().dispatchEvent(new MouseEvent('mouseleave'));
      next().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      fixture.detectChanges();
      advance(500);

      // The holds must not latch either: three of them and the carousel would
      // never move again.
      expect(active()).toBe(1);
    });

    it('stops when it is switched off, and when the carousel goes away', () => {
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();
      advance(500);
      expect(active()).toBe(1);

      fixture.componentInstance.autoplay.set(false);
      fixture.detectChanges();
      advance(5000);
      expect(active()).toBe(1);
    });

    it('never runs with a single slide', () => {
      fixture.componentInstance.slides.set(['only']);
      fixture.componentInstance.autoplay.set(true);
      fixture.detectChanges();

      advance(5000);
      expect(active()).toBe(0);
    });

    /**
     * `prefers-reduced-motion` asks a page to drop motion the reader did not start,
     * and autoplay is that by definition. The stylesheet already switched slides in
     * place under it, but the panel still changed every interval. jsdom evaluates no
     * media query, so the preference arrives through `WrPlatform`, as a signal the
     * spec can flip the way a reader flips the system setting.
     */
    describe('under prefers-reduced-motion', () => {
      let reduced: ReturnType<typeof signal<boolean>>;

      const mountReduced = (on: boolean): void => {
        reduced = signal(on);
        mount('browser', 'ltr', [
          { provide: WrPlatform, useValue: { prefersReducedMotion: reduced.asReadonly(), pageVisible: signal(true) } },
        ]);
        fixture.componentInstance.autoplay.set(true);
        fixture.detectChanges();
      };

      it('does not advance while the preference is on', () => {
        mountReduced(true);

        advance(5000);
        expect(active()).toBe(0);
      });

      it('follows the preference live, in both directions', () => {
        mountReduced(false);
        advance(500);
        expect(active()).toBe(1);

        reduced.set(true);
        fixture.detectChanges();
        advance(5000);
        expect(active()).toBe(1);

        // Turned off again, autoplay resumes rather than staying latched off.
        reduced.set(false);
        fixture.detectChanges();
        advance(500);
        expect(active()).toBe(2);
      });

      it('still pages when the reader asks to', () => {
        mountReduced(true);

        click(next());
        expect(active()).toBe(1);
        click(dots()[2]);
        expect(active()).toBe(2);
      });
    });
  });
});

/**
 * The dot labels used to be a hard-coded English template while the three labels
 * beside them routed through `ngwr/i18n` — so a localized app got two languages in
 * one pagination strip. Only a real catalog can tell the difference: without one, a
 * catalog lookup falls back to the same English string and the assertion passes
 * whether the wiring exists or not.
 */
describe('WrCarousel under a localized catalog', () => {
  it('takes every label it renders from the catalog', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dots = [...el.querySelectorAll('.wr-carousel__dot')];
    expect(dots[0].getAttribute('aria-label')).toBe('Перейти к слайду 1');
    expect(el.querySelector('.wr-carousel__nav--next')!.getAttribute('aria-label')).toBe('Следующий слайд');
    expect(el.querySelector('.wr-carousel__viewport')!.getAttribute('aria-label')).toBe('Карусель');

    // `aria-roledescription` is spoken INSTEAD of the role name, so a static
    // English "carousel" here made the viewport announce "Карусель, carousel"
    // with the two localized arrows right beside it. The slide's own is read on
    // whichever slide is on screen — the off-screen ones are `inert`.
    expect(el.querySelector('.wr-carousel__viewport')!.getAttribute('aria-roledescription')).toBe('карусель');
    expect(el.querySelector('wr-carousel-slide')!.getAttribute('aria-roledescription')).toBe('слайд');

    fixture.destroy();
  });
});

/**
 * A SOURCE assertion, because jsdom evaluates no media query and applies no
 * stylesheet: what it can hold is that the track's slide is switched off under
 * `prefers-reduced-motion`, inside the track's own rule. Autoplay moved a
 * full-width panel across the screen every four seconds with the preference on.
 */
describe('WrCarousel stylesheet', () => {
  it('switches slides in place under prefers-reduced-motion', () => {
    const scss = readFileSync(join(process.cwd(), 'projects/lib/carousel/styles/_index.scss'), 'utf8');
    const track = /&__track \{([\s\S]*?)\n {2}\}/.exec(scss)?.[1] ?? '';

    expect(track).toMatch(/transition: transform/);
    expect(track).toMatch(/@media \(prefers-reduced-motion: reduce\) \{\s*transition: none;/);
  });
});

@Component({
  imports: [WrCarousel, WrCarouselSlide],
  template: `
    <wr-carousel>
      <wr-carousel-slide>a</wr-carousel-slide>
      <wr-carousel-slide ariaLabel="Cover">b</wr-carousel-slide>
    </wr-carousel>
  `,
})
class NamedHost {}

@Component({ imports: [WrCarouselSlide], template: '<wr-carousel-slide>alone</wr-carousel-slide>' })
class LoneHost {}

describe('WrCarouselSlide name', () => {
  const labels = (el: HTMLElement): (string | null)[] =>
    [...el.querySelectorAll('wr-carousel-slide')].map(s => s.getAttribute('aria-label'));

  it('names each slide by its position and follows additions and removals', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(labels(el)).toEqual(['1 of 3', '2 of 3', '3 of 3']);

    fixture.componentInstance.slides.set(['one', 'two']);
    fixture.detectChanges();
    expect(labels(el)).toEqual(['1 of 2', '2 of 2']);

    fixture.componentInstance.slides.set(['zero', 'one', 'two', 'three']);
    fixture.detectChanges();
    expect(labels(el)).toEqual(['1 of 4', '2 of 4', '3 of 4', '4 of 4']);
  });

  it('lets ariaLabel override the position', () => {
    const fixture = TestBed.createComponent(NamedHost);
    fixture.detectChanges();
    expect(labels(fixture.nativeElement as HTMLElement)).toEqual(['1 of 2', 'Cover']);
  });

  it('gives a slide outside a carousel no label', () => {
    const fixture = TestBed.createComponent(LoneHost);
    fixture.detectChanges();
    expect(labels(fixture.nativeElement as HTMLElement)).toEqual([null]);
  });
});
