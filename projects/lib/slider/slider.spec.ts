import { Directionality } from '@angular/cdk/bidi';
import type { Type } from '@angular/core';
import { Component, signal } from '@angular/core';
import type { ComponentFixture } from '@angular/core/testing';
import { TestBed } from '@angular/core/testing';
import { FormField, form } from '@angular/forms/signals';

import { Subject } from 'rxjs';

import { WrFormField } from 'ngwr/form';
import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrSlider } from './slider';
import type { WrSliderMark, WrSliderValue } from './types';

/** jsdom's `setPointerCapture` throws for a pointer it never pressed, and a synthetic `pointerdown` is one. */
const allowCapture = (track: HTMLElement): void => {
  for (const thumb of track.querySelectorAll<HTMLElement>('.wr-slider__thumb')) {
    thumb.setPointerCapture = (): void => undefined;
    thumb.releasePointerCapture = (): void => undefined;
  }
};

@Component({
  imports: [WrSlider],
  template: `
    <wr-slider
      [(value)]="amount"
      [min]="min()"
      [max]="max()"
      [step]="step()"
      [disabled]="disabled()"
      (touch)="touched = touched + 1"
    />
  `,
})
class Host {
  readonly amount = signal<number | [number, number]>(50);
  readonly min = signal(0);
  readonly max = signal(100);
  readonly step = signal(1);
  readonly disabled = signal(false);
  touched = 0;
}

@Component({
  imports: [WrSlider],
  template: `<wr-slider range [(value)]="span" [min]="0" [max]="100" (touch)="touched = touched + 1" />`,
})
class RangeHost {
  readonly span = signal<[number, number]>([20, 80]);
  touched = 0;
}

/** Range mode with NO value bound and bounds that exclude the internal default. */
@Component({
  imports: [WrSlider],
  template: `<wr-slider range [min]="200" [max]="300" />`,
})
class UnboundRangeHost {}

@Component({
  imports: [WrSlider],
  template: `
    <wr-slider ariaLabel="Volume" />
    <wr-slider range ariaLabel="Price from" upperLabel="Price to" />
  `,
})
class LabelledHost {}

@Component({
  imports: [WrFormField, WrSlider],
  template: `<wr-form-field label="Volume"><wr-slider /></wr-form-field>`,
})
class FieldHost {}

@Component({
  imports: [WrFormField, WrSlider],
  template: `<wr-form-field label="Price"><wr-slider range /></wr-form-field>`,
})
class RangeFieldHost {}

/**
 * Dragging needs a real compositor, so what a unit suite can own here is the
 * half that does not: the ARIA contract a screen reader reads, and the keyboard
 * path — which for a slider is the ONLY path some users have.
 */
describe('WrSlider', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const thumb = (): HTMLElement => root().querySelector<HTMLElement>('[role="slider"]')!;
  const amount = (): number => fixture.componentInstance.amount() as number;

  const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    thumb().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('presents a thumb with the full ARIA slider contract', () => {
    expect(thumb().getAttribute('aria-valuemin')).toBe('0');
    expect(thumb().getAttribute('aria-valuemax')).toBe('100');
    expect(thumb().getAttribute('aria-valuenow')).toBe('50');
    // A native <button> carrying the role — focusable without a `tabindex`, and
    // it goes out of the tab order by itself when disabled.
    expect(thumb().tagName).toBe('BUTTON');
    expect((thumb() as HTMLButtonElement).disabled).toBe(false);
  });

  it('shows the minimum, and leaves the model alone, when a form reset writes null', () => {
    fixture.componentInstance.amount.set(null as unknown as number);
    fixture.detectChanges();

    expect(thumb().getAttribute('aria-valuenow')).toBe('0');
    expect(fixture.componentInstance.amount()).toBeNull();
  });

  it('moves aria-valuenow with the value', () => {
    fixture.componentInstance.amount.set(75);
    fixture.detectChanges();

    expect(thumb().getAttribute('aria-valuenow')).toBe('75');
  });

  it('steps with the arrows in both directions', () => {
    press('ArrowRight');
    expect(amount()).toBe(51);

    press('ArrowUp');
    expect(amount()).toBe(52);

    press('ArrowLeft');
    press('ArrowDown');
    expect(amount()).toBe(50);
  });

  it('leaves modifier + arrow to the browser', () => {
    for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      const event = press('ArrowRight', init);

      expect(event.defaultPrevented).toBe(false);
      expect(amount()).toBe(50);
    }
  });

  it('honours a custom step', () => {
    fixture.componentInstance.step.set(10);
    fixture.detectChanges();

    press('ArrowRight');
    expect(amount()).toBe(60);
  });

  it('clamps at both bounds', () => {
    fixture.componentInstance.amount.set(99);
    fixture.detectChanges();
    press('ArrowRight');
    press('ArrowRight');
    expect(amount()).toBe(100);

    fixture.componentInstance.amount.set(1);
    fixture.detectChanges();
    press('ArrowLeft');
    press('ArrowLeft');
    expect(amount()).toBe(0);
  });

  it('jumps to the bounds with Home and End', () => {
    press('Home');
    expect(amount()).toBe(0);

    press('End');
    expect(amount()).toBe(100);
  });

  it('takes a bigger stride with PageUp and PageDown', () => {
    const before = amount();
    press('PageUp');

    // A 1% step over a 0-100 range makes the keyboard unusable without one.
    expect(amount()).toBeGreaterThan(before + 1);
  });

  it('respects a min above zero', () => {
    fixture.componentInstance.min.set(20);
    fixture.componentInstance.amount.set(21);
    fixture.detectChanges();

    press('Home');
    expect([amount(), thumb().getAttribute('aria-valuemin')]).toEqual([20, '20']);
  });

  it('ignores the keyboard while disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    press('ArrowRight');
    expect(amount()).toBe(50);
  });

  it('leaves keys it does not own to the page', () => {
    expect(press('Tab').defaultPrevented).toBe(false);
  });

  /**
   * jsdom has neither layout nor `PointerEvent`, so the track gets a stubbed box
   * and the events are assembled by hand — the only way a unit suite reaches the
   * drag LIFECYCLE, which is what these two are about rather than the geometry.
   *
   * What it cannot reach is the browser behaviour underneath: a synthetic
   * `pointerdown` never focuses anything, so the first case can only assert that
   * the component calls `focus()` itself — which is precisely the fix, since
   * `preventDefault` is what suppressed the default focus in a real browser.
   */
  describe('grabbing a thumb', () => {
    const pointer = (type: string, init: Record<string, unknown> = {}): Event => {
      const event = new Event(type, { bubbles: true, cancelable: true });
      Object.assign(event, { pointerId: 1, button: 0, isPrimary: true, clientX: 0, ...init });
      return event;
    };

    /** A 200px track at x 0, plus the pointer-capture methods jsdom lacks. */
    const grab = (clientX: number): HTMLElement => {
      const track = root().querySelector<HTMLElement>('.wr-slider__track')!;
      track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
      const el = thumb();
      el.setPointerCapture = (): void => undefined;
      el.releasePointerCapture = (): void => undefined;
      el.dispatchEvent(pointer('pointerdown', { clientX }));
      fixture.detectChanges();
      return el;
    };

    it('focuses the thumb it grabs, so the arrows carry on after a drag', () => {
      const el = grab(100);

      expect(document.activeElement, 'a dragged slider was unreachable by keyboard until Tab found it again').toBe(el);
    });

    it('stops following a pointer whose gesture was cancelled', () => {
      const el = grab(100);
      // `pointercancel` is never followed by a `pointerup`, so the `up` closure
      // that removes the move listener never ran.
      el.dispatchEvent(pointer('pointercancel', { clientX: 100 }));
      fixture.detectChanges();

      // No button held — a hover, not a drag.
      el.dispatchEvent(pointer('pointermove', { clientX: 150, buttons: 0 }));
      fixture.detectChanges();

      expect(amount()).toBe(50);
    });

    it('ignores a secondary button and a non-primary pointer', () => {
      grab(100);
      expect(amount()).toBe(50);

      grab(150);
      const el = thumb();
      el.dispatchEvent(pointer('pointerdown', { clientX: 10, button: 2 }));
      el.dispatchEvent(pointer('pointerdown', { clientX: 10, isPrimary: false }));

      expect(amount()).toBe(75);
    });

    it('ignores a second pointer: it neither moves the value nor ends the drag', () => {
      const el = grab(100);

      el.dispatchEvent(pointer('pointermove', { clientX: 150, pointerId: 2 }));
      fixture.detectChanges();
      expect(amount(), 'a second touch moved the first drag').toBe(50);

      el.dispatchEvent(pointer('pointerup', { clientX: 150, pointerId: 2 }));
      el.dispatchEvent(pointer('pointermove', { clientX: 150 }));
      fixture.detectChanges();
      expect(amount(), 'a second touch lifting ended the first drag').toBe(75);
    });

    it('stops writing when the control is disabled mid-drag', () => {
      const el = grab(100);
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      el.dispatchEvent(pointer('pointermove', { clientX: 150 }));
      fixture.detectChanges();

      expect(amount()).toBe(50);
    });

    it('starts a drag from a press on the track', () => {
      const track = root().querySelector<HTMLElement>('.wr-slider__track')!;
      track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
      track.dispatchEvent(pointer('pointerdown', { clientX: 100 }));
      fixture.detectChanges();
      expect(amount()).toBe(50);

      thumb().dispatchEvent(pointer('pointermove', { clientX: 150 }));
      fixture.detectChanges();

      expect(amount(), 'a press on the track jumped once and let go of the pointer').toBe(75);
    });

    it('ignores a right-click on the track', () => {
      const track = root().querySelector<HTMLElement>('.wr-slider__track')!;
      track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
      track.dispatchEvent(pointer('pointerdown', { clientX: 150, button: 2 }));
      fixture.detectChanges();

      expect(amount()).toBe(50);
    });
  });

  /**
   * `touch` is what tells a bound field it may show its validation copy, and it
   * has always documented itself as firing on blur. Pointer-up and a
   * value-changing keypress were the only emitters, so a field tabbed into and
   * straight out of stayed untouched — the one case `touched` exists for.
   */
  describe('touched', () => {
    const touched = (): number => fixture.componentInstance.touched;

    it('emits when focus leaves, with no value change at all', () => {
      thumb().dispatchEvent(new FocusEvent('focusout', { bubbles: true }));

      expect(touched()).toBe(1);
      expect(amount()).toBe(50);
    });
  });

  describe('range mode', () => {
    let range: ReturnType<typeof TestBed.createComponent<RangeHost>>;

    const thumbs = (): HTMLElement[] => [
      ...(range.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="slider"]'),
    ];

    beforeEach(() => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      range = TestBed.createComponent(RangeHost);
      range.detectChanges();
    });

    afterEach(() => range.destroy());

    it('puts both thumbs at their bounds when a form reset writes null', () => {
      range.componentInstance.span.set(null as unknown as [number, number]);
      range.detectChanges();

      expect(thumbs().map(t => t.getAttribute('aria-valuenow'))).toEqual(['0', '100']);
      expect(range.componentInstance.span()).toBeNull();
    });

    it('gives each end its own thumb, named and bounded by the other', () => {
      expect(thumbs()).toHaveLength(2);
      expect(thumbs().map(t => t.getAttribute('aria-valuenow'))).toEqual(['20', '80']);
      // The ends bound each other, so a screen reader reads the real room each
      // thumb has rather than the whole track.
      expect(thumbs()[0].getAttribute('aria-valuemax')).toBe('80');
      expect(thumbs()[1].getAttribute('aria-valuemin')).toBe('20');
      expect(thumbs().map(t => t.getAttribute('aria-label'))).toEqual(['Lower value', 'Upper value']);
    });

    it('moves one end without disturbing the other', () => {
      thumbs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      range.detectChanges();

      expect(range.componentInstance.span()).toEqual([21, 80]);
    });

    it('does not let the lower end cross the upper one', () => {
      range.componentInstance.span.set([79, 80]);
      range.detectChanges();

      for (let i = 0; i < 4; i++) {
        thumbs()[0].dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
        range.detectChanges();
      }

      // Crossing would invert the range and every consumer reading `[from, to]`
      // would silently get them backwards.
      const [low, high] = range.componentInstance.span();
      expect(low).toBeLessThanOrEqual(high);
    });

    it('stays untouched while focus only moves from one thumb to the other', () => {
      // `focusout` bubbles to the host from either thumb, so without a
      // `relatedTarget` guard a Tab BETWEEN the two ends would report the field
      // touched before the user had left the control.
      thumbs()[0].dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: thumbs()[1] }));
      expect(range.componentInstance.touched).toBe(0);

      thumbs()[1].dispatchEvent(new FocusEvent('focusout', { bubbles: true }));
      expect(range.componentInstance.touched).toBe(1);
    });
    /**
     * An external `[80, 20]` used to seed `low = 80` and `high = 20`, so each
     * thumb reported an `aria-valuenow` outside its OWN bounds — the two bound
     * each other — and the fill was left with a start and no width, which made
     * a real range vanish.
     *
     * Ordered for the DISPLAY only: the model keeps what the host wrote, the
     * same asymmetry as the clamp beside it and for the same reason. It does
     * not contradict the contract that an edit to one end is never reordered —
     * that is scoped to while the user is still ON that end, and an external
     * write is not an interaction in progress.
     */
    it('orders an inverted range written from outside', async () => {
      range.componentInstance.span.set([80, 20]);
      range.detectChanges();
      await range.whenStable();

      for (const thumb of thumbs()) {
        const now = Number(thumb.getAttribute('aria-valuenow'));
        expect(now).toBeGreaterThanOrEqual(Number(thumb.getAttribute('aria-valuemin')));
        expect(now).toBeLessThanOrEqual(Number(thumb.getAttribute('aria-valuemax')));
      }

      // The model is untouched — the out-of-order pair is the host's data, and
      // may be exactly what a schema rule is reporting on.
      expect(range.componentInstance.span()).toEqual([80, 20]);
    });
  });

  /**
   * Under `dir="rtl"` the track is drawn the other way round: the minimum sits
   * on the RIGHT. Everything that names a side of the screen — the horizontal
   * arrows, the offset a pointer is measured by, and therefore which thumb a
   * track click grabs — has to follow it; everything that names a VALUE must
   * not. Every case here is a pair, because a suite that only asserts the RTL
   * half cannot tell "mirrors" from "always goes the other way".
   */
  /**
   * A thumb cannot render outside its own track, so the DISPLAY is clamped —
   * and the model is not.
   *
   * Writing the clamp back looks like the tidier answer and is the wrong one:
   * under `[formField]` the bounds arrive only through the schema's `min()` /
   * `max()` rules, so overwriting the value deletes the error those rules exist
   * to raise, and the write marks a pristine form dirty before the user has
   * touched anything.
   */
  describe('values it was handed but cannot represent', () => {
    it('pins the thumb at the bound and leaves the value alone', async () => {
      fixture.componentInstance.amount.set(500);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(thumb().getAttribute('aria-valuenow')).toBe('100');
      expect(amount(), 'the slider rewrote data it only had to draw').toBe(500);
    });

    it('reports an in-range number as soon as the user moves it', async () => {
      fixture.componentInstance.amount.set(500);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      press('ArrowDown');

      expect(amount()).toBe(99);
    });

    /**
     * `high` starts at the literal 100, which is not inside every `[min, max]`.
     * With no value bound the tuple branch never runs, so the thumb rendered
     * off the track and the first interaction committed `[low, 100]`.
     */
    it('seeds the high thumb inside the bounds when nothing was bound', async () => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const unbound = TestBed.createComponent(UnboundRangeHost);
      unbound.detectChanges();
      await unbound.whenStable();
      unbound.detectChanges();

      const values = [...(unbound.nativeElement as HTMLElement).querySelectorAll('[role="slider"]')].map(el =>
        Number(el.getAttribute('aria-valuenow'))
      );

      for (const v of values) {
        expect(v, `${v} is outside [200, 300]`).toBeGreaterThanOrEqual(200);
        expect(v).toBeLessThanOrEqual(300);
      }
      unbound.destroy();
    });
  });

  describe('reading direction', () => {
    type Direction = 'ltr' | 'rtl';

    /**
     * `Directionality` reads the document once, at construction, so a spec that
     * wants RTL provides the answer rather than trying to stage a document. The
     * DOM is left with no `dir` at all — nothing here reads one.
     */
    const mount = <T>(host: Type<T>, direction: Direction): ComponentFixture<T> => {
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({
        providers: [{ provide: Directionality, useValue: { value: direction, change: new Subject<Direction>() } }],
      });
      const mounted = TestBed.createComponent(host);
      mounted.detectChanges();
      return mounted;
    };

    const pressOn = (target: ComponentFixture<Host>, key: string, init: KeyboardEventInit = {}): number => {
      const el = (target.nativeElement as HTMLElement).querySelector<HTMLElement>('[role="slider"]')!;
      el.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
      target.detectChanges();
      return target.componentInstance.amount() as number;
    };

    /**
     * jsdom has no layout, so the track measures 0×0 and every ratio the
     * component takes divides by zero. A stubbed rect is what makes the pointer
     * maths — the thing under test — measurable at all: a 200px track pinned at
     * x 0, where `clientX: 150` is three quarters along it in LTR and one
     * quarter along it in RTL.
     */
    const trackOf = (target: ComponentFixture<unknown>, width = 200): HTMLElement => {
      const track = (target.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-slider__track')!;
      track.getBoundingClientRect = (): DOMRect =>
        ({ left: 0, right: width, width, top: 0, bottom: 8, height: 8, x: 0, y: 0 }) as DOMRect;
      return track;
    };

    const clickTrack = (target: ComponentFixture<unknown>, clientX: number): void => {
      const track = trackOf(target);
      allowCapture(track);
      track.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX }));
      target.detectChanges();
    };

    it('sends ArrowRight toward the visual right, which in RTL is the lower end', () => {
      expect(pressOn(mount(Host, 'ltr'), 'ArrowRight')).toBe(51);
      expect(pressOn(mount(Host, 'rtl'), 'ArrowRight')).toBe(49);
    });

    it('sends ArrowLeft the other way, in both directions', () => {
      expect(pressOn(mount(Host, 'ltr'), 'ArrowLeft')).toBe(49);
      expect(pressOn(mount(Host, 'rtl'), 'ArrowLeft')).toBe(51);
    });

    it('mirrors the Shift stride with the arrow it is holding', () => {
      expect(pressOn(mount(Host, 'ltr'), 'ArrowRight', { shiftKey: true })).toBe(60);
      expect(pressOn(mount(Host, 'rtl'), 'ArrowRight', { shiftKey: true })).toBe(40);
    });

    // The block axis is not what `dir` governs — flipping ↑ / ↓ would be a bug
    // only a Hebrew-speaking user ever reports.
    it('leaves the vertical arrows alone', () => {
      expect(pressOn(mount(Host, 'ltr'), 'ArrowUp')).toBe(51);
      expect(pressOn(mount(Host, 'rtl'), 'ArrowUp')).toBe(51);
      expect(pressOn(mount(Host, 'ltr'), 'ArrowDown')).toBe(49);
      expect(pressOn(mount(Host, 'rtl'), 'ArrowDown')).toBe(49);
    });

    // PageUp / PageDown name a stride, not a side, so they follow ↑ / ↓.
    it('leaves PageUp and PageDown alone', () => {
      expect(pressOn(mount(Host, 'ltr'), 'PageUp')).toBe(60);
      expect(pressOn(mount(Host, 'rtl'), 'PageUp')).toBe(60);
      expect(pressOn(mount(Host, 'ltr'), 'PageDown')).toBe(40);
      expect(pressOn(mount(Host, 'rtl'), 'PageDown')).toBe(40);
    });

    // Home / End mean first / last — a semantic position, not a physical one.
    it('keeps Home on the min and End on the max', () => {
      expect(pressOn(mount(Host, 'ltr'), 'Home')).toBe(0);
      expect(pressOn(mount(Host, 'rtl'), 'Home')).toBe(0);
      expect(pressOn(mount(Host, 'ltr'), 'End')).toBe(100);
      expect(pressOn(mount(Host, 'rtl'), 'End')).toBe(100);
    });

    it('measures a pointer from the edge the track starts at', () => {
      const ltr = mount(Host, 'ltr');
      clickTrack(ltr, 150);
      expect(ltr.componentInstance.amount()).toBe(75);

      // Same pixel, mirrored track: three quarters from the right is 25.
      const rtl = mount(Host, 'rtl');
      clickTrack(rtl, 150);
      expect(rtl.componentInstance.amount()).toBe(25);
    });

    it('grabs the thumb that is nearest ON SCREEN, so the pick mirrors too', () => {
      const ltr = mount(RangeHost, 'ltr');
      clickTrack(ltr, 180);
      expect(ltr.componentInstance.span()).toEqual([20, 90]);

      // In RTL the upper thumb is the one on the LEFT, so the very same click
      // near the right edge is nearest the LOWER end.
      const rtl = mount(RangeHost, 'rtl');
      clickTrack(rtl, 180);
      expect(rtl.componentInstance.span()).toEqual([10, 80]);
    });

    it('still refuses to let the ends cross, whichever key raises the low one', () => {
      const lowThumb = (target: ComponentFixture<RangeHost>): HTMLElement =>
        (target.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-slider__thumb--low')!;

      const walk = (target: ComponentFixture<RangeHost>, key: string): [number, number] => {
        target.componentInstance.span.set([79, 80]);
        target.detectChanges();
        for (let i = 0; i < 4; i++) {
          lowThumb(target).dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
          target.detectChanges();
        }
        return target.componentInstance.span();
      };

      expect(walk(mount(RangeHost, 'ltr'), 'ArrowRight')).toEqual([80, 80]);
      // ← is the raising key in RTL, and it stops at the neighbour just the same.
      expect(walk(mount(RangeHost, 'rtl'), 'ArrowLeft')).toEqual([80, 80]);
    });

    it('paints its parts on the inline axis, so the track mirrors from CSS alone', () => {
      // Not a pair: this is the reason there is no direction in the drawing
      // code at all. `inset-inline-start` IS `left` in LTR and the right edge
      // in RTL, so a physical `left` here would leave the thumb painted at the
      // wrong end of a track whose keyboard had already been mirrored.
      const painted = mount(Host, 'ltr');
      const thumb = (painted.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-slider__thumb--low')!;
      const fill = (painted.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-slider__fill')!;

      expect(thumb.style.getPropertyValue('inset-inline-start')).toBe('50%');
      expect(thumb.style.getPropertyValue('left')).toBe('');
      expect(fill.style.getPropertyValue('width')).toBe('50%');
      expect(fill.style.getPropertyValue('left')).toBe('');
    });

    it('needs no provider at all when nobody set a direction', () => {
      // `optional: true` — a consumer that never thought about `dir` must not
      // have to provide anything, and a bare TestBed must still behave as LTR.
      TestBed.resetTestingModule();
      TestBed.configureTestingModule({});
      const bare = TestBed.createComponent(Host);
      bare.detectChanges();

      expect(pressOn(bare, 'ArrowRight')).toBe(51);
    });
  });
});

/**
 * A thumb projects no text, so its `aria-label` IS its accessible name — and it
 * was a template literal with no catalog key behind it, which is the one shape
 * `check:a11y` cannot see: the name is present, so the structural rules pass
 * while every slider on the page announces the same English word.
 */
/**
 * `showValue` printed the raw number, so a slider over hours read "14" where the
 * field beside it read "14:00". `labelWith` maps the value for the label and
 * for `aria-valuetext`, so the thumb announces what the label shows.
 */
describe('WrSlider labelWith', () => {
  @Component({
    imports: [WrSlider],
    template: `<wr-slider [(value)]="amount" [range]="range()" [labelWith]="hour()" [max]="24" />`,
  })
  class LabelHost {
    readonly amount = signal<number | [number, number]>(14);
    readonly range = signal(false);
    readonly hour = signal<((value: number) => string) | undefined>(undefined);
  }

  const pad = (value: number): string => `${String(value).padStart(2, '0')}:00`;

  let fixture: ReturnType<typeof TestBed.createComponent<LabelHost>>;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const label = (): string => root().querySelector('.wr-slider__label')!.textContent.trim();
  const thumbs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="slider"]')];

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LabelHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('prints the number and announces no valuetext by default', () => {
    expect(label()).toBe('14');
    expect(thumbs()[0].hasAttribute('aria-valuetext')).toBe(false);
  });

  it('shows the mapped text on the label and on the thumb', () => {
    fixture.componentInstance.hour.set(pad);
    fixture.detectChanges();

    expect(label()).toBe('14:00');
    expect(thumbs()[0].getAttribute('aria-valuetext')).toBe('14:00');
    expect(thumbs()[0].getAttribute('aria-valuenow')).toBe('14');

    fixture.componentInstance.amount.set(9);
    fixture.detectChanges();
    expect(label()).toBe('09:00');
    expect(thumbs()[0].getAttribute('aria-valuetext')).toBe('09:00');
  });

  it('maps each end of a range on its own', () => {
    fixture.componentInstance.range.set(true);
    fixture.componentInstance.amount.set([9, 17]);
    fixture.componentInstance.hour.set(pad);
    fixture.detectChanges();

    expect(label()).toBe('09:00 – 17:00');
    expect(thumbs().map(t => t.getAttribute('aria-valuetext'))).toEqual(['09:00', '17:00']);
  });
});

describe('WrSlider thumb names', () => {
  afterEach(() => TestBed.resetTestingModule());

  const names = (fixture: ComponentFixture<unknown>): (string | null)[] =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll('[role="slider"]')].map(t =>
      t.getAttribute('aria-label')
    );

  it('comes from the catalog, not from the template', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(RangeHost);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const labels = names(fixture);
    expect(labels).toHaveLength(2);
    for (const label of labels) {
      expect(/\p{Script=Cyrillic}/u.test(label ?? ''), `"${label ?? ''}" is still English`).toBe(true);
    }
    // Two thumbs, two values: naming both ends the same word would read one name
    // over two numbers.
    expect(new Set(labels).size).toBe(2);
  });

  it('falls back to English when nothing is registered', () => {
    TestBed.configureTestingModule({});
    const single = TestBed.createComponent(Host);
    single.detectChanges();
    expect(names(single)).toEqual(['Value']);

    const range = TestBed.createComponent(RangeHost);
    range.detectChanges();
    expect(names(range)).toEqual(['Lower value', 'Upper value']);
  });

  it('lets a binding win over both, and names the range ends apart', () => {
    TestBed.configureTestingModule({});
    const fixture = TestBed.createComponent(LabelledHost);
    fixture.detectChanges();

    expect(names(fixture)).toEqual(['Volume', 'Price from', 'Price to']);
  });
});

/**
 * A `<wr-form-field>` renders its `<label for>` before it can see what was
 * projected into it, so the id has to be adopted from the other side. The
 * slider never did, and the failure is the quiet kind: the field looks exactly
 * as it always did, and `for` names an element that is nowhere in the document,
 * so clicking the label does nothing at all.
 *
 * Asserted through the document, not through the attribute alone — an id that
 * merely EXISTS on some element is what the bug already looked like. What makes
 * a field nameable is the label resolving to a labelable element inside it, and
 * only the thumb is one: `<wr-slider>` is a custom element, so a `for` aimed at
 * the host would resolve and still name nothing.
 */
describe('WrSlider inside a form field', () => {
  afterEach(() => TestBed.resetTestingModule());

  const build = (component: Type<unknown>): ComponentFixture<unknown> => {
    TestBed.configureTestingModule({});
    const fixture = TestBed.createComponent(component);
    fixture.detectChanges();
    return fixture;
  };

  it('answers to the id the label points at, on a labelable element', () => {
    const root = build(FieldHost).nativeElement as HTMLElement;
    const label = root.querySelector<HTMLLabelElement>('label')!;
    const target = root.querySelector(`#${CSS.escape(label.htmlFor)}`);

    expect(label.htmlFor).not.toBe('');
    expect(target).not.toBeNull();
    expect(target).toBe(root.querySelector('.wr-slider__thumb--low'));
    expect((target as HTMLElement).tagName).toBe('BUTTON');
  });

  it('puts it on the LOWER thumb in range mode, so one label names one value', () => {
    const root = build(RangeFieldHost).nativeElement as HTMLElement;
    const label = root.querySelector<HTMLLabelElement>('label')!;

    expect(root.querySelector('.wr-slider__thumb--low')!.getAttribute('id')).toBe(label.htmlFor);
    expect(root.querySelector('.wr-slider__thumb--high')!.getAttribute('id')).toBeNull();
  });

  it('carries no describedby or invalid flag while the field has nothing to say', () => {
    // An `aria-describedby` pointing at nothing is invalid, and announcing
    // "invalid" with no message is worse than staying quiet — so both attributes
    // are absent until `<wr-form-field>` publishes a message id.
    const root = build(FieldHost).nativeElement as HTMLElement;
    const thumb = root.querySelector<HTMLElement>('.wr-slider__thumb--low')!;

    expect(thumb.hasAttribute('aria-describedby')).toBe(false);
    expect(thumb.hasAttribute('aria-invalid')).toBe(false);
  });

  it('stamps no id at all on a slider standing on its own', () => {
    // The field is what supplies the id; a bare slider inventing one would put a
    // document-global name on a thumb nothing points at.
    const root = build(Host).nativeElement as HTMLElement;

    expect(root.querySelector('.wr-slider__thumb--low')!.getAttribute('id')).toBeNull();
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms app sends the user to a field —
 * the first invalid one after a failed submit, typically. It calls the bound
 * control's own `focus()`, and the host element's when there is none; this host
 * carries no tab stop, so without the method the call landed nowhere.
 */
describe('WrSlider focusBoundControl', () => {
  @Component({
    imports: [FormField, WrSlider],
    template: `
      <wr-slider class="single" [formField]="form.volume" />
      <wr-slider class="span" range [formField]="form.price" />
    `,
  })
  class FocusHost {
    readonly form = form(signal<{ volume: WrSliderValue; price: WrSliderValue }>({ volume: 40, price: [20, 80] }));
  }

  let fixture: ComponentFixture<FocusHost>;

  const lowThumb = (slider: string): HTMLButtonElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>(`.${slider} .wr-slider__thumb--low`)!;

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FocusHost);
    await fixture.whenStable();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('focuses the thumb, passing the options through', () => {
    const spy = vi.spyOn(lowThumb('single'), 'focus');

    fixture.componentInstance.form.volume().focusBoundControl({ preventScroll: true });

    expect(document.activeElement).toBe(lowThumb('single'));
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('focuses the lower thumb of a range, the first in the tab order', () => {
    fixture.componentInstance.form.price().focusBoundControl();

    expect(document.activeElement).toBe(lowThumb('span'));
  });
});

@Component({
  imports: [WrSlider],
  template: `
    <wr-slider
      [(value)]="amount"
      [range]="range()"
      [min]="0"
      [max]="100"
      [step]="5"
      [marks]="marks()"
      [snapToMarks]="snap()"
      [labelWith]="percent"
    />
  `,
})
class MarksHost {
  readonly amount = signal<WrSliderValue>(50);
  readonly range = signal(false);
  readonly snap = signal(false);
  readonly marks = signal<readonly WrSliderMark[]>([
    { value: 100, label: 'High' },
    { value: 0, label: 'Low' },
    { value: 25 },
    { value: 50, label: 'Medium' },
    { value: 140, label: 'Off the track' },
  ]);
  readonly percent = (value: number): string => `${value}%`;
}

describe('WrSlider marks', () => {
  type Direction = 'ltr' | 'rtl';
  let fixture: ComponentFixture<MarksHost>;

  const mount = (direction: Direction = 'ltr'): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: Directionality, useValue: { value: direction, change: new Subject<Direction>() } }],
    });
    fixture = TestBed.createComponent(MarksHost);
    fixture.detectChanges();
  };

  const host = (): MarksHost => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const ticks = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-slider__mark')];
  const labels = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-slider__mark-label')];
  const thumbs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="slider"]')];
  const offsets = (els: HTMLElement[]): string[] => els.map(el => el.style.getPropertyValue('inset-inline-start'));

  const press = (key: string, thumb = 0, init: KeyboardEventInit = {}): WrSliderValue => {
    thumbs()[thumb].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init }));
    fixture.detectChanges();
    return host().amount();
  };

  /** A 200px track at x 0: jsdom has no layout, so the rect is what makes a pointer mean a value. */
  const clickTrack = (clientX: number): WrSliderValue => {
    const track = root().querySelector<HTMLElement>('.wr-slider__track')!;
    track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
    allowCapture(track);
    track.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX }));
    fixture.detectChanges();
    return host().amount();
  };

  const set = (change: () => void): void => {
    change();
    fixture.detectChanges();
  };

  beforeEach(() => mount());
  afterEach(() => fixture.destroy());

  it('draws nothing extra without marks', () => {
    set(() => host().marks.set([]));

    expect(ticks()).toEqual([]);
    expect(root().querySelector('.wr-slider__mark-labels')).toBeNull();
  });

  it('draws a tick per mark inside the bounds, in value order, at its percentage', () => {
    expect(ticks().map(tick => tick.dataset['value'])).toEqual(['0', '25', '50', '100']);
    expect(offsets(ticks())).toEqual(['0%', '25%', '50%', '100%']);
  });

  it('places the ticks against the bounds, not against zero', () => {
    TestBed.resetTestingModule();
    @Component({
      imports: [WrSlider],
      template: `<wr-slider [min]="200" [max]="400" [marks]="[{ value: 250 }, { value: 400 }]" />`,
    })
    class Shifted {}
    const shifted = TestBed.createComponent(Shifted);
    shifted.detectChanges();

    const drawn = [...(shifted.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('.wr-slider__mark')];
    expect(offsets(drawn)).toEqual(['25%', '100%']);
  });

  it('prints the labelled ones under the track, at the same percentage', () => {
    expect(labels().map(label => label.textContent.trim())).toEqual(['Low', 'Medium', 'High']);
    expect(offsets(labels())).toEqual(['0%', '50%', '100%']);
    expect(root().querySelector('.wr-slider__mark-labels')!.getAttribute('aria-hidden')).toBe('true');
  });

  // The inline inset is the right edge under RTL, so the same numbers mirror.
  it('positions ticks and labels on the inline axis, so they mirror under RTL', () => {
    mount('rtl');

    expect(offsets(ticks())).toEqual(['0%', '25%', '50%', '100%']);
    expect(offsets(labels())).toEqual(['0%', '50%', '100%']);
    for (const el of [...ticks(), ...labels()]) expect(el.style.getPropertyValue('left')).toBe('');
  });

  const active = (): string[] =>
    ticks()
      .filter(tick => tick.classList.contains('wr-slider__mark--active'))
      .map(tick => tick.dataset['value']!);

  it('paints the marks up to the value as active', () => {
    expect(active()).toEqual(['0', '25', '50']);

    set(() => host().amount.set(30));
    expect(active()).toEqual(['0', '25']);
  });

  it('paints only the marks between the two thumbs in range mode', () => {
    set(() => {
      host().range.set(true);
      host().amount.set([25, 60]);
    });

    expect(active()).toEqual(['25', '50']);
  });

  it('keeps the step while snapToMarks is off: the marks are decoration', () => {
    expect(press('ArrowUp')).toBe(55);
    expect(clickTrack(64)).toBe(30);
  });

  describe('snapToMarks', () => {
    beforeEach(() => set(() => host().snap.set(true)));

    it('lands a pointer on the nearest mark', () => {
      expect(clickTrack(64)).toBe(25);
      expect(clickTrack(80)).toBe(50);
      expect(clickTrack(199)).toBe(100);
    });

    it('mirrors the pointer under RTL', () => {
      mount('rtl');
      set(() => host().snap.set(true));

      expect(clickTrack(150)).toBe(25);
    });

    it('steps from mark to mark with the arrows', () => {
      expect(press('ArrowUp')).toBe(100);
      expect(press('ArrowUp')).toBe(100);
      expect(press('ArrowDown')).toBe(50);
      expect(press('ArrowLeft')).toBe(25);
      expect(press('ArrowRight')).toBe(50);
    });

    it('takes one mark per PageUp, PageDown and Shift + arrow too', () => {
      set(() => host().amount.set(0));

      expect(press('PageUp')).toBe(25);
      expect(press('ArrowUp', 0, { shiftKey: true })).toBe(50);
      expect(press('PageDown')).toBe(25);
    });

    it('mirrors the horizontal arrows under RTL', () => {
      mount('rtl');
      set(() => host().snap.set(true));

      expect(press('ArrowRight')).toBe(25);
      expect(press('ArrowLeft')).toBe(50);
    });

    it('goes to the first and the last mark on Home and End', () => {
      set(() => host().marks.set([{ value: 20 }, { value: 40 }, { value: 80 }]));

      expect(press('Home')).toBe(20);
      expect(press('End')).toBe(80);
    });

    it('leaves a value between two marks for the nearer side the key names', () => {
      set(() => host().amount.set(30));

      expect(press('ArrowUp')).toBe(50);
      set(() => host().amount.set(30));
      expect(press('ArrowDown')).toBe(25);
    });

    it('snaps each end of a range and still refuses to cross', () => {
      set(() => {
        host().range.set(true);
        host().amount.set([25, 50]);
      });

      expect(press('ArrowUp', 0)).toEqual([50, 50]);
      expect(press('ArrowUp', 0)).toEqual([50, 50]);
      expect(press('ArrowUp', 1)).toEqual([50, 100]);
    });

    it('does nothing without marks: the step is back', () => {
      set(() => host().marks.set([]));

      expect(press('ArrowUp')).toBe(55);
    });
  });

  describe('aria-valuetext', () => {
    it('reads the label of the mark the thumb stands on', () => {
      expect(thumbs()[0].getAttribute('aria-valuetext')).toBe('Medium');
      expect(root().querySelector('.wr-slider__label')!.textContent.trim()).toBe('Medium');
    });

    it('falls back to labelWith on an unlabelled mark and between marks', () => {
      set(() => host().amount.set(25));
      expect(thumbs()[0].getAttribute('aria-valuetext')).toBe('25%');

      set(() => host().amount.set(60));
      expect(thumbs()[0].getAttribute('aria-valuetext')).toBe('60%');
    });

    it('reads each end of a range on its own', () => {
      set(() => {
        host().range.set(true);
        host().amount.set([0, 60]);
      });

      expect(thumbs().map(thumb => thumb.getAttribute('aria-valuetext'))).toEqual(['Low', '60%']);
    });
  });
});

@Component({
  imports: [WrSlider],
  template: `
    <wr-slider
      [(value)]="amount"
      [orientation]="orientation()"
      [range]="range()"
      [marks]="marks()"
      [snapToMarks]="snap()"
    />
  `,
})
class VerticalHost {
  readonly amount = signal<WrSliderValue>(50);
  readonly orientation = signal<'horizontal' | 'vertical'>('vertical');
  readonly range = signal(false);
  readonly snap = signal(false);
  readonly marks = signal<readonly WrSliderMark[]>([]);
}

describe('WrSlider vertical', () => {
  type Direction = 'ltr' | 'rtl';
  let fixture: ComponentFixture<VerticalHost>;

  const mount = (direction: Direction = 'ltr'): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: Directionality, useValue: { value: direction, change: new Subject<Direction>() } }],
    });
    fixture = TestBed.createComponent(VerticalHost);
    fixture.detectChanges();
  };

  const host = (): VerticalHost => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const slider = (): HTMLElement => root().querySelector<HTMLElement>('wr-slider')!;
  const thumbs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="slider"]')];
  const part = (name: string): HTMLElement => root().querySelector<HTMLElement>(`.wr-slider__${name}`)!;
  const style = (el: HTMLElement, property: string): string => el.style.getPropertyValue(property);

  const press = (key: string, thumb = 0): WrSliderValue => {
    thumbs()[thumb].dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
    return host().amount();
  };

  /**
   * A 200px tall track from y 100 to y 300, and wide enough that a ratio read
   * off the X axis by mistake would land somewhere else.
   */
  const clickTrack = (clientY: number, clientX = 5): WrSliderValue => {
    const track = part('track');
    track.getBoundingClientRect = (): DOMRect =>
      ({ left: 0, right: 10, width: 10, top: 100, bottom: 300, height: 200 }) as DOMRect;
    allowCapture(track);
    track.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX, clientY }));
    fixture.detectChanges();
    return host().amount();
  };

  const set = (change: () => void): void => {
    change();
    fixture.detectChanges();
  };

  beforeEach(() => mount());
  afterEach(() => fixture.destroy());

  it('says so to assistive tech and to the stylesheet', () => {
    expect(thumbs()[0].getAttribute('aria-orientation')).toBe('vertical');
    expect(slider().classList.contains('wr-slider--vertical')).toBe(true);
  });

  it('leaves a horizontal slider exactly as it was', () => {
    set(() => host().orientation.set('horizontal'));

    expect(thumbs()[0].hasAttribute('aria-orientation')).toBe(false);
    expect(slider().className).toBe('wr-slider');
    expect(style(thumbs()[0], 'inset-inline-start')).toBe('50%');
    expect(style(thumbs()[0], 'bottom')).toBe('');
    expect(style(part('fill'), 'width')).toBe('50%');
    expect(style(part('fill'), 'height')).toBe('');
    expect(style(part('label'), 'bottom')).toBe('');
  });

  it('paints every part up from the bottom of the track', () => {
    set(() => {
      host().amount.set(30);
      host().marks.set([{ value: 20, label: 'Quiet' }]);
    });

    expect(style(thumbs()[0], 'bottom')).toBe('30%');
    expect(style(thumbs()[0], 'inset-inline-start')).toBe('');
    expect(style(part('fill'), 'bottom')).toBe('0%');
    expect(style(part('fill'), 'height')).toBe('30%');
    expect(style(part('fill'), 'width')).toBe('');
    expect(style(part('mark'), 'bottom')).toBe('20%');
    expect(style(part('mark-label'), 'bottom')).toBe('20%');
    expect(style(part('mark-label'), 'inset-inline-start')).toBe('');
  });

  it('puts the value label beside the thumb', () => {
    set(() => host().amount.set(30));

    expect(style(part('label'), 'bottom')).toBe('30%');
  });

  it('reads a pointer off the Y axis, with the bottom as the minimum', () => {
    expect(clickTrack(300)).toBe(0);
    expect(clickTrack(250)).toBe(25);
    expect(clickTrack(100)).toBe(100);
    expect(clickTrack(400), 'below the track').toBe(0);
  });

  it('does not mirror the pointer under RTL', () => {
    mount('rtl');

    expect(clickTrack(250, 9)).toBe(25);
  });

  it('raises the value with ArrowUp and ArrowRight, lowers it with ArrowDown and ArrowLeft', () => {
    expect(press('ArrowUp')).toBe(51);
    expect(press('ArrowRight')).toBe(52);
    expect(press('ArrowDown')).toBe(51);
    expect(press('ArrowLeft')).toBe(50);
  });

  it('keeps those keys the same under RTL', () => {
    mount('rtl');

    expect(press('ArrowRight')).toBe(51);
    expect(press('ArrowLeft')).toBe(50);
    expect(press('ArrowUp')).toBe(51);
  });

  it('keeps PageUp, PageDown, Home and End', () => {
    expect(press('PageUp')).toBe(60);
    expect(press('PageDown')).toBe(50);
    expect(press('Home')).toBe(0);
    expect(press('End')).toBe(100);
  });

  it('snaps to marks on both paths', () => {
    set(() => {
      host().marks.set([{ value: 0 }, { value: 50 }, { value: 100 }]);
      host().snap.set(true);
    });

    expect(clickTrack(140)).toBe(100);
    expect(press('ArrowLeft')).toBe(50);
    expect(press('ArrowRight')).toBe(100);
  });

  describe('range mode', () => {
    beforeEach(() =>
      set(() => {
        host().range.set(true);
        host().amount.set([20, 80]);
      })
    );

    it('marks both thumbs vertical and stacks them on the track', () => {
      expect(thumbs().map(thumb => thumb.getAttribute('aria-orientation'))).toEqual(['vertical', 'vertical']);
      expect(thumbs().map(thumb => style(thumb, 'bottom'))).toEqual(['20%', '80%']);
      expect(style(part('fill'), 'bottom')).toBe('20%');
      expect(style(part('fill'), 'height')).toBe('60%');
    });

    it('centres the value label on the selected stretch', () => {
      expect(style(part('label'), 'bottom')).toBe('50%');
    });

    it('grabs the thumb nearest the pointer on the Y axis', () => {
      expect(clickTrack(120)).toEqual([20, 90]);
      expect(clickTrack(280)).toEqual([10, 90]);
    });

    it('moves each end from the keyboard without crossing', () => {
      expect(press('ArrowRight', 0)).toEqual([21, 80]);
      expect(press('ArrowDown', 1)).toEqual([21, 79]);

      set(() => host().amount.set([79, 80]));
      press('ArrowUp', 0);
      expect(press('ArrowUp', 0)).toEqual([80, 80]);
    });
  });
});

describe('the tap area of a thumb', () => {
  const at = (root: HTMLElement): string[] =>
    [...root.querySelectorAll<HTMLElement>('.wr-slider__thumb')].map(thumb =>
      thumb.style.getPropertyValue('--_thumb-at')
    );

  it('learns where each thumb stands on the rail', () => {
    const fixture = TestBed.createComponent(RangeHost);
    fixture.detectChanges();

    expect(at(fixture.nativeElement as HTMLElement)).toEqual(['0.2', '0.8']);
  });

  it.each([
    { pressed: 'high', clientX: 181, grabbed: 'low' },
    { pressed: 'high', clientX: 196, grabbed: 'high' },
    { pressed: 'low', clientX: 190, grabbed: 'low' },
    { pressed: 'high', clientX: 190, grabbed: 'high' },
  ])('gives a press at $clientX on the $pressed thumb to the $grabbed one', ({ pressed, clientX, grabbed }) => {
    const fixture = TestBed.createComponent(RangeHost);
    fixture.componentInstance.span.set([90, 100]);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const track = root.querySelector<HTMLElement>('.wr-slider__track')!;
    track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
    allowCapture(track);

    root
      .querySelector(`.wr-slider__thumb--${pressed}`)!
      .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX }));

    expect(document.activeElement).toBe(root.querySelector(`.wr-slider__thumb--${grabbed}`));
  });

  describe('two thumbs on one value', () => {
    const setup = (value: number): { drag: (from: number, to: number) => void; host: RangeHost; root: HTMLElement } => {
      const fixture = TestBed.createComponent(RangeHost);
      fixture.componentInstance.span.set([value, value]);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const track = root.querySelector<HTMLElement>('.wr-slider__track')!;
      track.getBoundingClientRect = (): DOMRect => ({ left: 0, right: 200, width: 200 }) as DOMRect;
      allowCapture(track);
      const high = root.querySelector('.wr-slider__thumb--high')!;
      const send = (type: string, clientX: number): boolean =>
        high.dispatchEvent(new MouseEvent(type, { bubbles: true, cancelable: true, clientX }));
      return {
        root,
        host: fixture.componentInstance,
        drag: (from, to) => {
          send('pointerdown', from);
          send('pointermove', to);
          send('pointerup', to);
          fixture.detectChanges();
        },
      };
    };

    it.each([
      { name: 'back from the end', value: 100, from: 200, to: 120, result: [60, 100], focused: 'low' },
      {
        name: 'back in the middle, held right of centre',
        value: 50,
        from: 104,
        to: 60,
        result: [30, 50],
        focused: 'low',
      },
      {
        name: 'forward in the middle, held left of centre',
        value: 50,
        from: 96,
        to: 160,
        result: [50, 80],
        focused: 'high',
      },
    ])('come apart: $name', ({ value, from, to, result, focused }) => {
      const { drag, host, root } = setup(value);
      drag(from, to);

      expect(host.span()).toEqual(result);
      expect(document.activeElement).toBe(root.querySelector(`.wr-slider__thumb--${focused}`));
    });

    it('stay together under a press that goes nowhere', () => {
      const { drag, host } = setup(50);
      drag(96, 96);

      expect(host.span()).toEqual([50, 50]);
    });

    it.each([
      { clientX: 160, result: [50, 80] },
      { clientX: 40, result: [20, 50] },
    ])('come apart under a press on the rail at $clientX', ({ clientX, result }) => {
      const { host, root } = setup(50);
      root
        .querySelector('.wr-slider__track')!
        .dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, cancelable: true, clientX }));

      expect(host.span()).toEqual(result);
    });
  });

  it('shifts inward by it for a finger, the other way right to left', () => {
    const css = compileSass(`@use 'slider/styles';`);
    const coarse = css.slice(css.indexOf('--_reach') - 200);

    expect(css).toContain(
      '--_reach: calc((0.5 - var(--_thumb-at, 0.5)) * max(0px, 44px - var(--wr-slider-thumb-width)))'
    );
    expect(coarse).toMatch(/\.wr-slider__thumb::after \{[^}]*left: calc\(50% \+ var\(--_reach\)\)/);
    expect(coarse).toMatch(/\[dir=rtl\] \.wr-slider__thumb::after \{[^}]*left: calc\(50% - var\(--_reach\)\)/);
  });
});
