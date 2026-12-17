import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormField, disabled, form, readonly } from '@angular/forms/signals';

import { Subject } from 'rxjs';

import { type WrI18nCatalog, provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrColorPicker } from './color-picker';
import type { WrColorFormat } from './types';

@Component({
  imports: [WrColorPicker],
  template: `
    <wr-color-picker
      [(value)]="value"
      [alpha]="alpha()"
      [format]="format()"
      [swatches]="swatches()"
      [disabled]="disabled()"
      (touch)="touched = touched + 1"
    />
  `,
})
class Host {
  readonly value = signal('#ff8800');
  readonly alpha = signal(true);
  readonly format = signal<WrColorFormat>('hex');
  readonly swatches = signal<readonly string[]>(['#00ff00', '#0000ff40']);
  readonly disabled = signal(false);
  touched = 0;
}

/**
 * The colour maths has its own spec next door; this file is about the component's
 * two contracts. First, what lands in `value` — the format was a documented input
 * that nothing read, so every picker emitted hex whatever it was told. Second, the
 * drag: jsdom has no layout and no `PointerEvent`, so surfaces get a stubbed rect
 * and events are built by hand, which is the only way to assert what a gesture
 * does to the colour.
 */
describe('WrColorPicker', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const sv = (): HTMLElement => root().querySelector<HTMLElement>('.wr-color-picker__sv')!;
  const hue = (): HTMLElement => root().querySelector<HTMLElement>('.wr-color-picker__slider--hue')!;
  const alphaBar = (): HTMLElement | null => root().querySelector<HTMLElement>('.wr-color-picker__slider--alpha');
  const hexField = (): HTMLInputElement =>
    root().querySelector<HTMLInputElement>('.wr-color-picker__inputs--hex input')!;
  /** A colour as the hex field prints it: the alpha digits only below full opacity. */
  const printed = (hex: string): string => hex.toLowerCase().replace(/^(#[0-9a-f]{6})ff$/, '$1');
  const swatches = (): HTMLButtonElement[] => [
    ...root().querySelectorAll<HTMLButtonElement>('.wr-color-picker__swatch'),
  ];
  const value = (): string => fixture.componentInstance.value();

  /**
   * A pointer event jsdom does not implement, with the fields the component
   * reads. `setPointerCapture` is stubbed on the surface for the same reason.
   */
  const pointer = (type: string, init: Partial<PointerEvent> = {}): Event => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId: 1, button: 0, isPrimary: true, clientX: 0, clientY: 0, ...init });
    return event;
  };

  /**
   * Give a surface a 200×100 box at the origin, so a fraction is a coordinate.
   *
   * `right` and `bottom` are declared as well as `left` / `top`: a real `DOMRect`
   * derives them, a literal does not, and the RTL branch of the drag measures
   * from `rect.right`. Left off, it reads `undefined` and every RTL fraction
   * comes back `NaN` — which `wrClamp` turns into a plausible-looking number rather
   * than an error.
   */
  const place = (el: HTMLElement): HTMLElement => {
    el.getBoundingClientRect = (): DOMRect =>
      ({ left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 }) as DOMRect;
    el.setPointerCapture = (): void => undefined;
    el.releasePointerCapture = (): void => undefined;
    return el;
  };

  const drag = (el: HTMLElement, x: number, y = 0, init: Partial<PointerEvent> = {}): void => {
    place(el).dispatchEvent(pointer('pointerdown', { clientX: x, clientY: y, ...init }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('reads the incoming colour into the surfaces and the hex field', () => {
    expect(hexField().value).toBe('#ff8800');
    expect(root().querySelector<HTMLElement>('.wr-color-picker__thumb')!.style.left).toBe('100%');
  });

  it('falls back to black for a value it cannot read', () => {
    fixture.componentInstance.value.set('not a colour');
    fixture.detectChanges();

    expect(hexField().value).toBe('#000000');
  });

  it('treats a null written by a classic form reset as empty', () => {
    fixture.componentInstance.value.set(null as unknown as string);
    fixture.detectChanges();

    expect(hexField().value).toBe('#000000');
  });

  describe('the format it emits', () => {
    it('writes hex by default', () => {
      drag(hue(), 0);
      expect(value()).toMatch(/^#[0-9a-f]{8}$/);
    });

    it('writes rgba when asked, rather than hex regardless', () => {
      // `format` was declared, documented, and forwarded by the trigger — and
      // never read, so every picker emitted hex whatever it was told.
      fixture.componentInstance.format.set('rgba');
      fixture.detectChanges();
      drag(alphaBar()!, 100);

      expect(value()).toBe('rgba(255, 136, 0, 0.5)');
    });

    it('writes hsla when asked', () => {
      fixture.componentInstance.format.set('hsla');
      fixture.detectChanges();
      drag(alphaBar()!, 200);

      expect(value()).toBe('hsla(32, 100%, 50%, 1)');
    });

    it('sheds the alpha channel from every format when the slider is off', () => {
      fixture.componentInstance.alpha.set(false);
      fixture.componentInstance.format.set('rgba');
      fixture.detectChanges();
      drag(hue(), 0);

      expect(value()).toBe('rgb(255, 0, 0)');
      expect(alphaBar()).toBeNull();
    });

    it('reads a colour written in any format it can emit', () => {
      // The picker receives back what it wrote — from a form patch, a route
      // param, a stored theme — and parsing only hex there turned every non-hex
      // value into black. Note this has to be a value the picker did NOT emit
      // itself: its own last emit is skipped by design, so re-feeding it proves
      // nothing about parsing.
      // The hsl spellings land one step off (`#007fff`, not `#0080ff`): 50%
      // lightness is 127.5 of 255, and the conversion rounds down through
      // floating point. That is the maths, not the parsing.
      for (const [written, expected] of [
        ['rgba(0, 128, 255, 0.5)', '#0080ff80'],
        ['rgb(0 128 255)', '#0080ff'],
        ['hsla(210, 100%, 50%, 0.5)', '#007fff80'],
        ['hsl(210deg 100% 50%)', '#007fff'],
      ] as const) {
        fixture.componentInstance.value.set(written);
        fixture.detectChanges();
        expect(hexField().value, written).toBe(expected);
      }
    });
  });

  describe('dragging', () => {
    it('reads the saturation / value square as a fraction of its box', () => {
      drag(sv(), 100, 50);

      // Half across, half down: saturation 50%, value 50%.
      const thumb = root().querySelector<HTMLElement>('.wr-color-picker__thumb')!;
      expect(thumb.style.left).toBe('50%');
      expect(thumb.style.top).toBe('50%');
    });

    it('clamps a drag that leaves the box', () => {
      drag(sv(), -500, 500);

      const thumb = root().querySelector<HTMLElement>('.wr-color-picker__thumb')!;
      expect(thumb.style.left).toBe('0%');
      expect(thumb.style.top).toBe('100%');
    });

    it('maps the hue slider across the full circle', () => {
      drag(hue(), 100);
      expect(value().toLowerCase()).toBe('#00ffffff');

      drag(hue(), 200);
      expect(value().toLowerCase()).toBe('#ff0000ff');
    });

    it('keeps following the pointer while it moves', () => {
      const bar = place(hue());
      bar.dispatchEvent(pointer('pointerdown', { clientX: 0 }));
      bar.dispatchEvent(pointer('pointermove', { clientX: 100 }));
      fixture.detectChanges();

      expect(value().toLowerCase()).toBe('#00ffffff');
    });

    it('ignores anything but the primary button and the primary pointer', () => {
      const before = value();
      drag(hue(), 100, 0, { button: 2 });
      expect(value()).toBe(before);

      drag(hue(), 100, 0, { isPrimary: false });
      expect(value()).toBe(before);
    });

    it('stops writing when the control is disabled mid-drag', () => {
      const bar = place(hue());
      bar.dispatchEvent(pointer('pointerdown', { clientX: 0 }));
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      const before = value();
      bar.dispatchEvent(pointer('pointermove', { clientX: 100 }));
      fixture.detectChanges();

      expect(value()).toBe(before);
    });

    it('stops following a pointer whose gesture was cancelled', () => {
      // `pointercancel` is never followed by a `pointerup`, so the move listener
      // outlived the drag: the surface kept repainting under a hovering pointer.
      const bar = place(hue());
      bar.dispatchEvent(pointer('pointerdown', { clientX: 0 }));
      bar.dispatchEvent(pointer('pointercancel', { clientX: 0 }));
      fixture.detectChanges();
      const after = value();

      // Half way across, not all the way: hue 360 is hue 0, so a move to the far
      // edge would land back on the colour it started from and prove nothing.
      bar.dispatchEvent(pointer('pointermove', { clientX: 100 }));
      fixture.detectChanges();
      expect(value()).toBe(after);
    });

    it('marks itself touched when the gesture ends', () => {
      const bar = place(hue());
      bar.dispatchEvent(pointer('pointerdown', { clientX: 10 }));
      expect(fixture.componentInstance.touched).toBe(0);

      bar.dispatchEvent(pointer('pointerup', { clientX: 10 }));
      expect(fixture.componentInstance.touched).toBe(1);
    });

    it('does nothing at all while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();
      const before = value();
      drag(hue(), 100);

      expect(value()).toBe(before);
    });
  });

  describe('what the hex field prints', () => {
    const type = (text: string): void => {
      hexField().value = text;
      hexField().dispatchEvent(new Event('input'));
      fixture.detectChanges();
      hexField().dispatchEvent(new Event('blur'));
      fixture.detectChanges();
    };

    it('prints six digits at full opacity while value keeps its eight', () => {
      fixture.componentInstance.value.set('#3969e2ff');
      fixture.detectChanges();

      expect(hexField().value).toBe('#3969e2');

      drag(hue(), 0);
      expect(value().toLowerCase()).toBe('#e23939ff');
      expect(hexField().value).toBe('#e23939');
    });

    it('prints eight digits once the colour is translucent', () => {
      fixture.componentInstance.value.set('#3969e280');
      fixture.detectChanges();

      expect(hexField().value).toBe('#3969e280');

      drag(alphaBar()!, 200);
      expect(value().toLowerCase()).toBe('#3969e2ff');
      expect(hexField().value).toBe('#3969e2');
    });

    it('takes a typed hex of six digits or of eight', () => {
      type('#00ff00');
      expect(value().toLowerCase()).toBe('#00ff00ff');
      expect(hexField().value).toBe('#00ff00');

      type('#00ff0080');
      expect(value().toLowerCase()).toBe('#00ff0080');
      expect(hexField().value).toBe('#00ff0080');

      type('#0000ffff');
      expect(value().toLowerCase()).toBe('#0000ffff');
      expect(hexField().value).toBe('#0000ff');
    });
  });

  describe('typing and swatches', () => {
    it('takes a hex the moment it becomes valid, and ignores it until then', () => {
      const field = hexField();
      field.value = '#00f';
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(value().toLowerCase()).toBe('#0000ffff');

      field.value = '#00';
      field.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(value().toLowerCase()).toBe('#0000ffff');
    });

    /**
     * "Ignore this write" is not "ignore this string, forever".
     *
     * The guard that stops a drag re-quantising through its own hex round-trip
     * was set and never cleared, so once the picker had emitted a colour, an
     * app writing that same colour back — a reset button, a form patch, an
     * undo — was dropped for the rest of the component's life.
     */
    it('honours an external write of a colour it emitted earlier', async () => {
      const original = fixture.componentInstance.value();

      // The picker emits: pick a swatch.
      swatches()[0].click();
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      const emitted = value();
      expect(emitted.toLowerCase()).not.toBe(original.toLowerCase());

      // Somewhere else moves it away...
      fixture.componentInstance.value.set(original);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
      expect(hexField().value.toLowerCase()).toContain('ff8800');

      // ...and then back to exactly what the picker had emitted.
      fixture.componentInstance.value.set(emitted);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();

      expect(hexField().value.toLowerCase(), 'the write-back was swallowed').toBe(printed(emitted));
    });

    it('honours a write back to a colour it emitted without moving', async () => {
      const settle = async (): Promise<void> => {
        fixture.detectChanges();
        await fixture.whenStable();
        fixture.detectChanges();
      };
      const nudge = (): void => {
        sv().dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
      };

      // Saturation is already at its end, so the second nudge emits the colour
      // the model holds: a write that changes nothing.
      nudge();
      await settle();
      const held = value();
      nudge();
      await settle();
      expect(value()).toBe(held);

      fixture.componentInstance.value.set('#00ff00ff');
      await settle();
      expect(hexField().value.toLowerCase()).toBe('#00ff00');

      fixture.componentInstance.value.set(held);
      await settle();

      expect(hexField().value.toLowerCase(), 'the write-back was swallowed').toBe(printed(held));
      expect(hue().getAttribute('aria-valuenow')).toBe('32');
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 100%');
    });

    it('puts the canonical value back in the field on blur', () => {
      const field = hexField();
      field.value = 'garbage';
      field.dispatchEvent(new Event('input'));
      // Change detection between the two events, because the binding only writes
      // the field back when the value it last wrote has actually changed — in a
      // browser each event is its own CD pass.
      fixture.detectChanges();
      field.dispatchEvent(new Event('blur'));
      fixture.detectChanges();

      expect(field.value).toBe('#ff8800');
      expect(fixture.componentInstance.touched).toBe(1);
    });

    it('applies a swatch, keeping the alpha the swatch does not mention', () => {
      // A 6-digit swatch says nothing about alpha, and `wrParseHex` reports the
      // absence as 1 — so picking a preset used to snap a translucent colour
      // back to fully opaque.
      drag(alphaBar()!, 100);
      expect(value().toLowerCase()).toBe('#ff880080');

      swatches()[0].click();
      fixture.detectChanges();
      expect(value().toLowerCase()).toBe('#00ff0080');
    });

    it('takes the alpha from a swatch that carries one', () => {
      swatches()[1].click();
      fixture.detectChanges();

      expect(value().toLowerCase()).toBe('#0000ff40');
    });

    it('disables the swatch buttons along with everything else', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      expect(swatches().every(button => button.disabled)).toBe(true);
    });
  });

  describe('the numeric tabs', () => {
    const tab = (label: string): void => {
      const button = [...root().querySelectorAll<HTMLElement>('.wr-color-picker__tabs button')].find(
        b => b.textContent.trim() === label
      )!;
      button.click();
      fixture.detectChanges();
    };
    const fields = (): HTMLInputElement[] => [
      ...root().querySelectorAll<HTMLInputElement>('.wr-color-picker__inputs input'),
    ];

    it('shows the channels of the current colour', () => {
      tab('RGB');
      expect(fields().map(f => f.value)).toEqual(['255', '136', '0', '100']);

      tab('HSL');
      expect(fields().map(f => f.value)).toEqual(['32', '100', '50', '100']);
    });

    it('applies an edited rgb channel', () => {
      tab('RGB');
      const [r] = fields();
      r.value = '0';
      r.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(value().toLowerCase()).toBe('#008800ff');
    });

    it('clamps an rgb channel to the byte range', () => {
      tab('RGB');
      const [r] = fields();
      r.value = '999';
      r.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(value().toLowerCase().startsWith('#ff')).toBe(true);
    });

    it('applies an edited hsl channel as a percentage', () => {
      tab('HSL');
      const [, s] = fields();
      s.value = '0';
      s.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      // Saturation zero at half lightness is mid grey, whatever the hue was.
      expect(value().toLowerCase()).toBe('#808080ff');
    });

    it('reads the alpha field as a percentage', () => {
      tab('RGB');
      const alphaInput = fields()[3];
      alphaInput.value = '50';
      alphaInput.dispatchEvent(new Event('input'));
      fixture.detectChanges();

      expect(value().toLowerCase()).toBe('#ff880080');
    });

    it('ignores a box emptied mid-retype rather than committing zero', () => {
      // `Number('')` is 0, so clearing a box to retype it committed black — or, for
      // the alpha box, a fully transparent colour.
      tab('HSL');
      const [, , l, a] = fields();
      l.value = '';
      l.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(value()).toBe('#ff8800');

      a.value = '';
      a.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(value()).toBe('#ff8800');
    });

    it('keeps hue and saturation through a lightness of zero', () => {
      // HSL re-derived from RGB has no hue or saturation at black, so retyping L as
      // `0` and then `60` turned an orange into grey for good.
      tab('HSL');
      const l = fields()[2];
      for (const typed of ['0', '6', '60']) {
        l.value = typed;
        l.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      }

      expect(fields().map(f => f.value)).toEqual(['32', '100', '60', '100']);
      expect(value().toLowerCase()).toBe('#ffa033ff');
    });

    it('keeps the hue through a saturation of zero', () => {
      tab('HSL');
      const s = fields()[1];
      for (const typed of ['0', '1', '10']) {
        s.value = typed;
        s.dispatchEvent(new Event('input'));
        fixture.detectChanges();
      }

      expect(fields().map(f => f.value)).toEqual(['32', '10', '50', '100']);
    });
  });

  /**
   * The three surfaces were bare `<div>`s with a `(pointerdown)` and nothing
   * else: no role, no name, no tab stop, no key handler — WCAG F59, the
   * published failure of 4.1.2. jsdom cannot say where a thumb ended up on
   * screen, but it can say exactly what the accessibility tree publishes and
   * what a key does to the colour, which is the whole of this.
   */
  describe('the keyboard and what it announces', () => {
    const key = (el: HTMLElement, k: string, init: KeyboardEventInit = {}): boolean => {
      const event = new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init });
      el.dispatchEvent(event);
      fixture.detectChanges();
      return event.defaultPrevented;
    };

    it('leaves modifier + arrow to the browser', () => {
      for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
        const before = hue().getAttribute('aria-valuenow');
        expect(key(hue(), 'ArrowRight', init)).toBe(false);
        expect(key(sv(), 'ArrowRight', init)).toBe(false);
        expect(hue().getAttribute('aria-valuenow')).toBe(before);
      }
    });

    it('publishes the hue bar as a named slider with a value', () => {
      expect(hue().getAttribute('role')).toBe('slider');
      expect(hue().getAttribute('aria-label')).toBe('Hue');
      expect(hue().getAttribute('tabindex')).toBe('0');
      expect(hue().getAttribute('aria-valuemin')).toBe('0');
      expect(hue().getAttribute('aria-valuemax')).toBe('360');
      // #ff8800 is 32°.
      expect(hue().getAttribute('aria-valuenow')).toBe('32');
    });

    it('publishes the alpha bar as a slider whose value reads as a percentage', () => {
      expect(alphaBar()!.getAttribute('role')).toBe('slider');
      expect(alphaBar()!.getAttribute('aria-label')).toBe('Opacity');
      expect(alphaBar()!.getAttribute('aria-valuenow')).toBe('100');
      expect(alphaBar()!.getAttribute('aria-valuetext')).toBe('100%');
    });

    it('names the sv canvas with both of the values it holds', () => {
      // A `role="group"` has no `aria-valuenow`, and this surface drives two
      // numbers, so the name is where they can be read.
      expect(sv().getAttribute('role')).toBe('group');
      expect(sv().getAttribute('tabindex')).toBe('0');
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 100%');
    });

    it('steps the hue with the arrows, and jumps with Home / End', () => {
      expect(key(hue(), 'ArrowRight')).toBe(true);
      expect(hue().getAttribute('aria-valuenow')).toBe('33');

      key(hue(), 'ArrowLeft', { shiftKey: true });
      expect(hue().getAttribute('aria-valuenow')).toBe('23');

      key(hue(), 'Home');
      expect(hue().getAttribute('aria-valuenow')).toBe('0');
      expect(value().toLowerCase()).toBe('#ff0000ff');

      key(hue(), 'End');
      expect(hue().getAttribute('aria-valuenow')).toBe('360');
    });

    it('steps alpha and writes it into the emitted colour', () => {
      key(alphaBar()!, 'ArrowDown', { shiftKey: true });

      expect(alphaBar()!.getAttribute('aria-valuenow')).toBe('90');
      expect(value().toLowerCase()).toBe('#ff8800e6');
    });

    it('takes the coarse step on PageUp and PageDown, on both sliders', () => {
      expect(key(hue(), 'PageUp')).toBe(true);
      expect(hue().getAttribute('aria-valuenow')).toBe('42');

      expect(key(hue(), 'PageDown')).toBe(true);
      key(hue(), 'PageDown');
      expect(hue().getAttribute('aria-valuenow')).toBe('22');

      key(alphaBar()!, 'PageDown');
      expect(alphaBar()!.getAttribute('aria-valuenow')).toBe('90');
      expect(value().toLowerCase()).toContain('e6');

      key(alphaBar()!, 'PageUp');
      key(alphaBar()!, 'PageUp');
      expect(alphaBar()!.getAttribute('aria-valuenow')).toBe('100');
    });

    it('stops PageDown at the low end of the hue', () => {
      key(hue(), 'Home');
      key(hue(), 'PageDown');

      expect(hue().getAttribute('aria-valuenow')).toBe('0');
    });

    it('runs the sv canvas along saturation left to right and brightness up and down', () => {
      key(sv(), 'ArrowLeft', { shiftKey: true });
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 90% and 100%');

      key(sv(), 'ArrowDown', { shiftKey: true });
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 90% and 90%');

      key(sv(), 'ArrowRight');
      key(sv(), 'ArrowUp');
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 91% and 91%');

      // And the keystrokes reach `value`, not just the surface.
      expect(value().toLowerCase()).toBe('#e88615ff');
    });

    it('takes the coarse brightness step on PageUp and PageDown, and the saturation ends on Home and End', () => {
      expect(key(sv(), 'PageDown')).toBe(true);
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 90%');

      key(sv(), 'PageUp');
      key(sv(), 'PageUp');
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 100%');

      expect(key(sv(), 'Home')).toBe(true);
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 0% and 100%');
      expect(value().toLowerCase()).toBe('#ffffffff');

      expect(key(sv(), 'End')).toBe(true);
      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 100%');
    });

    it('stops at the ends rather than wrapping round', () => {
      key(sv(), 'ArrowRight');
      key(sv(), 'ArrowUp');

      expect(sv().getAttribute('aria-label')).toBe('Saturation and brightness, 100% and 100%');
    });

    it('leaves keys it does not act on to the page', () => {
      expect(key(hue(), 'Tab')).toBe(false);
      expect(key(sv(), 'Enter')).toBe(false);
      expect(hue().getAttribute('aria-valuenow')).toBe('32');
    });

    it('is out of the tab order and inert while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      for (const surface of [sv(), hue(), alphaBar()!]) {
        expect(surface.getAttribute('tabindex')).toBe('-1');
        expect(surface.getAttribute('aria-disabled')).toBe('true');
      }

      key(hue(), 'ArrowRight');
      expect(hue().getAttribute('aria-valuenow')).toBe('32');
    });

    it('reports the control as touched when a surface is left', () => {
      sv().dispatchEvent(new FocusEvent('blur'));
      fixture.detectChanges();

      expect(fixture.componentInstance.touched).toBe(1);
    });
  });
});

/**
 * The format strip and the channel captions.
 *
 * A `colorPicker` catalog section already existed and held the slider names, so
 * these nine were not a section nobody had written — they were strings that had
 * simply not been put in the one beside them. Three lived in a TypeScript array
 * (`{ value: 'hex', label: 'HEX' }`) and the rest as literals in the template.
 *
 * Each caption is inside the `<label>` that names its number input, so this is
 * accessible-name coverage and not decoration — and `A%` / `S%` / `L%` are one
 * string each, sign included, because a locale that spaces the sign differently
 * has to move the letter with it.
 */
describe('WrColorPicker — channel captions are localizable', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const captions = (): string[] =>
    [...root().querySelectorAll('.wr-color-picker__field-label')].map(el => el.textContent.trim());
  const tabs = (): string[] => [...root().querySelectorAll('.wr-segmented__option')].map(el => el.textContent.trim());

  /** By POSITION, since the labels under test are the thing being changed. */
  const openTab = (index: number): void => {
    [...root().querySelectorAll<HTMLElement>('.wr-color-picker__tabs button')][index].click();
    fixture.detectChanges();
  };

  const mount = async (catalog?: WrI18nCatalog): Promise<void> => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: catalog
        ? [provideWrI18n({ defaultLocale: 'xx', availableLocales: ['xx'] }), provideWrI18nStaticLoader({ xx: catalog })]
        : [],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await Promise.resolve();
    await Promise.resolve();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('keeps the shipped abbreviations when nothing is configured', async () => {
    await mount();

    expect(tabs()).toEqual(['HEX', 'RGB', 'HSL']);
    // The strip above already says HEX: the field is named, not captioned.
    expect(captions()).toEqual([]);
    const field = root().querySelector<HTMLInputElement>('.wr-color-picker__inputs--hex input')!;
    expect(field.getAttribute('aria-label')).toBe('HEX');
    expect(field.closest('label')!.textContent.trim()).toBe('');
  });

  it('reads every RGB caption from the catalog, sign and all', async () => {
    await mount({
      colorPicker: {
        channelRed: 'Кр',
        channelGreen: 'Зл',
        channelBlue: 'Си',
        channelAlpha: 'Пр %',
      },
    });
    openTab(1);

    expect(captions()).toEqual(['Кр', 'Зл', 'Си', 'Пр %']);
  });

  it('reads every HSL caption from the catalog', async () => {
    await mount({
      colorPicker: {
        channelHue: 'Т',
        channelSaturation: 'Н %',
        channelLightness: 'Я %',
        channelAlpha: 'Пр %',
      },
    });
    openTab(2);

    expect(captions()).toEqual(['Т', 'Н %', 'Я %', 'Пр %']);
  });

  it('renames the format strip too', async () => {
    // `tabOptions` had to become a `computed` for this: `WrSegmentedOption.label`
    // is a plain string, so a constant array can never follow a catalog that
    // lands after the first change-detection pass, let alone a locale switch.
    await mount({ colorPicker: { formatHex: '16', formatRgb: 'КЗС', formatHsl: 'ТНЯ' } });

    expect(tabs()).toEqual(['16', 'КЗС', 'ТНЯ']);
  });
});

/**
 * Reading direction.
 *
 * The picker holds two kinds of surface and they answer this question
 * differently on purpose, so every case below is a PAIR: the hue and alpha bars
 * are one-value tracks with `role="slider"` and mirror, the SV canvas is a
 * two-axis picture with `role="group"` and does not. An RTL assertion on its own
 * cannot tell "mirrors correctly" from "always goes the same way", so each
 * direction states the outcome the other contradicts.
 *
 * `Directionality` resolves the document's direction when it is constructed, so
 * the honest way to test the other one is to provide a fake — writing
 * `document.dir` mid-file would leak into whatever runs after it.
 */
describe('WrColorPicker under a reading direction', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const sv = (): HTMLElement => root().querySelector<HTMLElement>('.wr-color-picker__sv')!;
  const hue = (): HTMLElement => root().querySelector<HTMLElement>('.wr-color-picker__slider--hue')!;
  const alphaBar = (): HTMLElement => root().querySelector<HTMLElement>('.wr-color-picker__slider--alpha')!;

  const pointer = (type: string, clientX: number, clientY = 0): Event => {
    const event = new Event(type, { bubbles: true, cancelable: true });
    Object.assign(event, { pointerId: 1, button: 0, isPrimary: true, clientX, clientY });
    return event;
  };

  /** A 200×100 box at the origin, `right` included — the RTL branch measures from it. */
  const place = (el: HTMLElement): HTMLElement => {
    el.getBoundingClientRect = (): DOMRect =>
      ({ left: 0, top: 0, right: 200, bottom: 100, width: 200, height: 100 }) as DOMRect;
    el.setPointerCapture = (): void => undefined;
    el.releasePointerCapture = (): void => undefined;
    return el;
  };

  const mount = (dir: Direction): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Directionality,
          useValue: { value: dir, valueSignal: signal(dir), change: new Subject<Direction>() },
        },
      ],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };

  const drag = (el: HTMLElement, x: number, y = 0): void => {
    place(el).dispatchEvent(pointer('pointerdown', x, y));
    fixture.detectChanges();
  };

  const key = (el: HTMLElement, name: string): void => {
    el.dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  /** Where a thumb declares itself along its own track, whichever inset carries it. */
  const at = (el: HTMLElement): string =>
    el.querySelector<HTMLElement>('.wr-color-picker__thumb')!.getAttribute('style') ?? '';

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('measures the hue track from its left edge in LTR', () => {
    mount('ltr');
    drag(hue(), 50);

    // A quarter across a 200px track is 90° of hue.
    expect(hue().getAttribute('aria-valuenow')).toBe('90');
  });

  it('measures it from the right edge in RTL, where the track starts', () => {
    mount('rtl');
    drag(hue(), 50);

    // The same physical pixel is three quarters along a mirrored track.
    expect(hue().getAttribute('aria-valuenow')).toBe('270');
  });

  it('puts full opacity at the reader’s end of the alpha track in both directions', () => {
    // Measured in a browser before the fix: opacity 100% sat at the physical
    // right edge under `dir="rtl"` — the reader's START — while the format strip
    // beside it mirrored correctly. The fraction is direction free; what mirrors
    // is the inset that carries it, and the stylesheet flips the gradient to
    // match.
    mount('ltr');
    drag(alphaBar(), 200);
    expect(at(alphaBar())).toContain('inset-inline-start: 100%');

    mount('rtl');
    drag(alphaBar(), 0);
    expect(at(alphaBar())).toContain('inset-inline-start: 100%');
  });

  it('does not mirror the SV canvas, which is a picture rather than a track', () => {
    // A colour field has no start and no end, so there is nothing to mirror —
    // and the component says so itself by giving it `role="group"`, because it
    // carries two values and a slider has one.
    mount('ltr');
    drag(sv(), 50, 50);
    expect(at(sv())).toContain('left: 25%');

    mount('rtl');
    drag(sv(), 50, 50);
    expect(at(sv())).toContain('left: 25%');
  });

  it('steps hue up on ArrowRight in LTR and down on the same key in RTL', () => {
    mount('ltr');
    key(hue(), 'ArrowRight');
    expect(hue().getAttribute('aria-valuenow')).toBe('33');

    mount('rtl');
    key(hue(), 'ArrowRight');
    expect(hue().getAttribute('aria-valuenow')).toBe('31');
  });

  it('leaves the vertical arrows alone, which name a value and not a side', () => {
    mount('rtl');
    key(hue(), 'ArrowUp');

    expect(hue().getAttribute('aria-valuenow')).toBe('33');
  });

  it('keeps Home and End on the canvas unmirrored, like its arrows: the picture does not flip', () => {
    mount('rtl');

    key(sv(), 'Home');
    expect(sv().getAttribute('aria-label')).toMatch(/, 0% and /);

    key(sv(), 'End');
    expect(sv().getAttribute('aria-label')).toMatch(/, 100% and /);
  });
});

/**
 * `focusBoundControl()` is how a Signal Forms app sends the user to a field —
 * the first invalid one after a failed submit, typically. It calls the bound
 * control's own `focus()`, and the host element's when there is none; this host
 * carries no tab stop, so without the method the call landed nowhere.
 */
describe('WrColorPicker focusBoundControl', () => {
  @Component({
    imports: [FormField, WrColorPicker],
    template: `<wr-color-picker [formField]="form.brand" />`,
  })
  class FocusHost {
    readonly off = signal(false);
    readonly locked = signal(false);
    readonly form = form(signal({ brand: '#ff8800' }), path => {
      disabled(path.brand, () => this.off());
      readonly(path.brand, () => this.locked());
    });
  }

  let fixture: ComponentFixture<FocusHost>;

  const host = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-color-picker')!;
  const sv = (): HTMLElement => host().querySelector<HTMLElement>('.wr-color-picker__sv')!;

  beforeEach(async () => {
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FocusHost);
    await fixture.whenStable();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('focuses the saturation surface, the first stop, passing the options through', () => {
    const spy = vi.spyOn(sv(), 'focus');

    fixture.componentInstance.form.brand().focusBoundControl({ preventScroll: true });

    expect(document.activeElement).toBe(sv());
    expect(spy).toHaveBeenCalledWith({ preventScroll: true });
  });

  it('still focuses a read-only picker, whose surfaces keep their tab stop', async () => {
    fixture.componentInstance.locked.set(true);
    await fixture.whenStable();

    fixture.componentInstance.form.brand().focusBoundControl();

    expect(document.activeElement).toBe(sv());
  });

  // Every surface drops to `tabindex="-1"` while disabled, which a script can
  // still focus — so this holds only because the method checks.
  it('leaves a disabled picker alone', async () => {
    fixture.componentInstance.off.set(true);
    await fixture.whenStable();

    fixture.componentInstance.form.brand().focusBoundControl();

    expect(host().contains(document.activeElement)).toBe(false);
  });
});
