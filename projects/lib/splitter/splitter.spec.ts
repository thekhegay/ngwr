import { Directionality } from '@angular/cdk/bidi';
import type { Direction } from '@angular/cdk/bidi';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Subject } from 'rxjs';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

import { WrSplitter } from './splitter';

@Component({
  imports: [WrSplitter],
  template: `
    <wr-splitter
      [(position)]="split"
      [orientation]="orientation()"
      [minPosition]="min()"
      [maxPosition]="max()"
      [disabled]="disabled()"
    >
      <div wrSplitterStart>left</div>
      <div wrSplitterEnd>right</div>
    </wr-splitter>
  `,
})
class Host {
  readonly split = signal(50);
  readonly orientation = signal<'horizontal' | 'vertical'>('horizontal');
  readonly min = signal(0);
  readonly max = signal(100);
  readonly disabled = signal(false);
}

let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
const splitter = (): HTMLElement => root().querySelector<HTMLElement>('wr-splitter')!;
const divider = (): HTMLElement => root().querySelector<HTMLElement>('[role="separator"]')!;
const startPane = (): HTMLElement => root().querySelector<HTMLElement>('.wr-splitter__pane--start')!;
const endPane = (): HTMLElement => root().querySelector<HTMLElement>('.wr-splitter__pane--end')!;
const position = (): number => fixture.componentInstance.split();

const press = (key: string, init: KeyboardEventInit = {}): KeyboardEvent => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
  divider().dispatchEvent(event);
  fixture.detectChanges();
  return event;
};

/**
 * jsdom has neither `PointerEvent` nor pointer capture, so the drag is driven with
 * a `MouseEvent` carrying the two properties the handler reads. `isPrimary` has to
 * be defined explicitly: it does not exist on `MouseEvent`, and reading it as
 * `undefined` makes the primary-pointer guard reject every synthetic event —
 * which silently turned the button test green for the wrong reason.
 */
const pointerDown = ({ button = 0, isPrimary = true }: { button?: number; isPrimary?: boolean } = {}): void => {
  const el = divider();
  el.setPointerCapture = () => undefined;
  el.releasePointerCapture = () => undefined;
  const event = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button });
  Object.defineProperty(event, 'isPrimary', { value: isPrimary });
  el.dispatchEvent(event);
  fixture.detectChanges();
};

const pointerMove = (clientX: number, clientY = 0): void => {
  divider().dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX, clientY }));
  fixture.detectChanges();
};

/**
 * jsdom lays nothing out, so the host measures 0×0 and every drag divides by zero.
 * A stubbed 200×100 box at the origin gives the pointer maths something to be right
 * or wrong about — and makes the two directions land on different numbers.
 */
const measureHost = (): void => {
  splitter().getBoundingClientRect = (): DOMRect => ({
    left: 0,
    right: 200,
    width: 200,
    top: 0,
    bottom: 100,
    height: 100,
    x: 0,
    y: 0,
    toJSON: () => ({}),
  });
};

/**
 * A focusable `role="separator"` is an interactive widget, so it owes the same
 * things `wr-slider` owes: a name, a range, a position that moves, and arrows that
 * move it. The panes are sized by `flex-basis` percentages, which is the one piece
 * of layout jsdom CAN report — the inline style itself — so the split is asserted
 * through that rather than through geometry.
 */
describe('WrSplitter', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('presents the divider as a separator with a range and a position', () => {
    expect(divider().getAttribute('aria-valuemin')).toBe('0');
    expect(divider().getAttribute('aria-valuemax')).toBe('100');
    expect(divider().getAttribute('aria-valuenow')).toBe('50');
    expect(divider().getAttribute('tabindex')).toBe('0');
    // A horizontal split is divided by a VERTICAL separator.
    expect(divider().getAttribute('aria-orientation')).toBe('vertical');
  });

  it('names the divider, because a focusable separator needs a name', () => {
    // Without this a screen reader reaches it and says only "separator, 50". Every
    // other named control here routes a `*Label` input through the i18n catalog.
    expect(divider().getAttribute('aria-label')).toBeTruthy();
  });

  it('sizes both panes from the position', () => {
    expect(startPane().style.flexBasis).toBe('50%');
    expect(endPane().style.flexBasis).toBe('50%');

    fixture.componentInstance.split.set(30);
    fixture.detectChanges();
    expect(startPane().style.flexBasis).toBe('30%');
    expect(endPane().style.flexBasis).toBe('70%');
  });

  it('resizes with the arrows for the orientation it is in', () => {
    press('ArrowRight');
    expect(position()).toBe(51);
    press('ArrowLeft');
    expect(position()).toBe(50);

    // The vertical arrows belong to the other orientation and must be left alone.
    expect(press('ArrowDown').defaultPrevented).toBe(false);
    expect(position()).toBe(50);

    fixture.componentInstance.orientation.set('vertical');
    fixture.detectChanges();
    press('ArrowDown');
    expect(position()).toBe(51);
    expect(divider().getAttribute('aria-orientation')).toBe('horizontal');
  });

  it('lands a drag on a tenth of a percent, so the value it announces is readable', () => {
    // The raw quotient of a pointer position reached `aria-valuenow` and the
    // two-way binding as `29.99999822054938` — read out by a screen reader digit
    // by digit and handed to a host persisting the layout.
    measureHost();
    pointerDown();
    pointerMove(59.9999964);

    expect(position()).toBe(30);
    expect(divider().getAttribute('aria-valuenow')).toBe('30');

    pointerMove(123.456);
    expect(position()).toBe(61.7);
  });

  it('steps the arrows onto whole numbers after a fractional position', () => {
    fixture.componentInstance.split.set(30.4);
    fixture.detectChanges();

    press('ArrowRight');
    expect(position()).toBe(31);
    press('ArrowLeft', { shiftKey: true });
    expect(position()).toBe(21);
  });

  it('takes a bigger step with shift', () => {
    press('ArrowRight', { shiftKey: true });
    expect(position()).toBe(60);
  });

  it('jumps to the bounds with Home and End', () => {
    fixture.componentInstance.min.set(20);
    fixture.componentInstance.max.set(80);
    fixture.detectChanges();

    press('End');
    expect(position()).toBe(80);
    press('Home');
    expect(position()).toBe(20);
  });

  it('stops at the bounds instead of running past them', () => {
    fixture.componentInstance.min.set(20);
    fixture.componentInstance.max.set(80);
    fixture.detectChanges();

    press('Home');
    press('ArrowLeft');
    expect(position()).toBe(20);
    press('End');
    press('ArrowRight');
    expect(position()).toBe(80);
  });

  it('pulls an out-of-range write back into the range', async () => {
    // `position` is a `model`, so `[(position)]` and a restored layout both write
    // straight into it. Unclamped it produced `aria-valuenow="150"` against a
    // `valuemax` of 100 — an invalid ARIA state — and a pane sized `150%`.
    fixture.componentInstance.split.set(150);
    await fixture.whenStable();

    expect(position()).toBe(100);
    expect(divider().getAttribute('aria-valuenow')).toBe('100');
    expect(startPane().style.flexBasis).toBe('100%');

    fixture.componentInstance.split.set(-20);
    await fixture.whenStable();
    expect(position()).toBe(0);
  });

  it('goes inert and announces it when disabled', () => {
    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();

    expect(root().querySelector('.wr-splitter--disabled')).not.toBeNull();
    expect(divider().getAttribute('aria-disabled')).toBe('true');
    expect(divider().getAttribute('tabindex')).toBe('-1');

    press('ArrowRight');
    expect(position()).toBe(50);
  });

  it('takes focus when the pointer grabs the divider', () => {
    // `pointerdown` is prevented so the drag does not select text, and that also
    // suppresses the click's default focus — so after a mouse drag the arrows did
    // nothing until the user went and found the divider with Tab. `wr-slider`
    // focuses its thumb for the same reason.
    pointerDown();
    expect(document.activeElement).toBe(divider());
  });

  it('ignores a press that is not the primary button or the primary pointer', () => {
    // `dragging` was set for ANY pointerdown, so holding the right button over the
    // divider and moving resized the panes; a second finger could take over a drag
    // the same way.
    pointerDown({ button: 2 });
    pointerMove(10);
    expect(position()).toBe(50);
    expect(document.activeElement).not.toBe(divider());

    pointerDown({ isPrimary: false });
    pointerMove(10);
    expect(position()).toBe(50);
  });

  it('carries the orientation into the class list', () => {
    expect(root().querySelector('.wr-splitter--horizontal')).not.toBeNull();

    fixture.componentInstance.orientation.set('vertical');
    fixture.detectChanges();
    expect(root().querySelector('.wr-splitter--vertical')).not.toBeNull();
    expect(root().querySelector('.wr-splitter--horizontal')).toBeNull();
  });
});

/**
 * Reading direction is an INPUT concern here, not only a layout one. `flex-direction: row`
 * already puts the start pane on the right under `dir="rtl"` for free — so a drag and a
 * pair of arrows that still counted from the left moved the divider AWAY from the gesture
 * asking for it, and `(clientX - rect.left)` read 0 where the start pane was widest.
 *
 * `Directionality` reads the document once, at construction, so the direction is supplied
 * as a fake rather than by writing to `document.dir` — and every case is paired with its
 * LTR twin, because "mirrors correctly" and "always goes one way" are indistinguishable
 * from an RTL assertion on its own.
 */
describe('WrSplitter and reading direction', () => {
  const setup = (direction: Direction): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: Directionality, useValue: { value: direction, change: new Subject<Direction>() } }],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('sends the arrows toward the visual side they name', () => {
    // Per the APG, arrows follow the VISUAL axis: under RTL the start pane is on the
    // right, so the visual right is the LOW end of the range.
    setup('ltr');
    press('ArrowRight');
    expect(position()).toBe(51);
    press('ArrowLeft');
    expect(position()).toBe(50);
    press('ArrowRight', { shiftKey: true });
    expect(position()).toBe(60);

    setup('rtl');
    press('ArrowRight');
    expect(position()).toBe(49);
    press('ArrowLeft');
    expect(position()).toBe(50);
    press('ArrowRight', { shiftKey: true });
    expect(position()).toBe(40);
  });

  it('measures a drag from the inline-start edge', () => {
    setup('ltr');
    measureHost();
    pointerDown();
    pointerMove(150);
    expect(position()).toBe(75);

    setup('rtl');
    measureHost();
    pointerDown();
    pointerMove(150);
    // Same pixel, other edge: 150 of a 200-wide box is a quarter of the way from the
    // right, and the right is where the start pane begins.
    expect(position()).toBe(25);
  });

  it('leaves Home and End alone, because first/last is semantic rather than physical', () => {
    setup('ltr');
    press('End');
    expect(position()).toBe(100);
    press('Home');
    expect(position()).toBe(0);

    setup('rtl');
    press('End');
    expect(position()).toBe(100);
    press('Home');
    expect(position()).toBe(0);
  });

  it('leaves the vertical split untouched — `dir` governs the inline axis only', () => {
    setup('rtl');
    fixture.componentInstance.orientation.set('vertical');
    fixture.detectChanges();
    measureHost();

    press('ArrowDown');
    expect(position()).toBe(51);
    press('ArrowUp');
    expect(position()).toBe(50);
    pointerDown();
    pointerMove(0, 25);
    expect(position()).toBe(25);

    setup('ltr');
    fixture.componentInstance.orientation.set('vertical');
    fixture.detectChanges();
    measureHost();

    press('ArrowDown');
    expect(position()).toBe(51);
    press('ArrowUp');
    expect(position()).toBe(50);
    pointerDown();
    pointerMove(0, 25);
    expect(position()).toBe(25);
  });

  it('does not mirror the pane percentages, which flex-direction already handles', () => {
    // The twin here asserts the SAME number on purpose: `position` is the size of the
    // start pane, and `flex-direction: row` puts that pane on the right by itself.
    // Swapping the bases here as well would mirror the layout twice, back to LTR.
    setup('rtl');
    fixture.componentInstance.split.set(30);
    fixture.detectChanges();
    expect(startPane().style.flexBasis).toBe('30%');
    expect(endPane().style.flexBasis).toBe('70%');

    setup('ltr');
    fixture.componentInstance.split.set(30);
    fixture.detectChanges();
    expect(startPane().style.flexBasis).toBe('30%');
    expect(endPane().style.flexBasis).toBe('70%');
  });

  it('announces the value it was given, rather than the side it was painted on', () => {
    // Another deliberate same-outcome twin, and the one most likely to be "fixed" by
    // mistake: under RTL the divider IS further left for a bigger `position`, which
    // reads like `aria-valuenow` should report `100 - position` to match. It must not.
    // `aria-valuenow` is the value the app binds through `[(position)]` — a native
    // `<input type="range">` under `dir="rtl"` renders mirrored and keeps its value —
    // so reversing it here would make the announcement disagree with the model, and
    // reverse the range against a `valuemin`/`valuemax` that stayed put.
    for (const direction of ['rtl', 'ltr'] as const) {
      setup(direction);
      fixture.componentInstance.split.set(30);
      fixture.detectChanges();
      expect(divider().getAttribute('aria-valuenow')).toBe('30');
      expect(divider().getAttribute('aria-valuemin')).toBe('0');
      expect(divider().getAttribute('aria-valuemax')).toBe('100');
      // The separator line is vertical in a horizontal split in both directions too:
      // `aria-orientation` describes the divider's own axis, not the reading order.
      expect(divider().getAttribute('aria-orientation')).toBe('vertical');
    }
  });
});

@Component({
  imports: [WrSplitter],
  template: `
    <wr-splitter
      [(position)]="split"
      [(collapsed)]="collapsed"
      [collapsible]="collapsible()"
      [minPosition]="min()"
      [disabled]="disabled()"
    >
      <div wrSplitterStart><button type="button">left</button></div>
      <div wrSplitterEnd>right</div>
    </wr-splitter>
  `,
})
class CollapsibleHost {
  readonly split = signal(30);
  readonly collapsed = signal(false);
  readonly collapsible = signal<'start' | 'end' | null>('start');
  readonly min = signal(20);
  readonly disabled = signal(false);
}

describe('WrSplitter collapsible pane', () => {
  let host: ReturnType<typeof TestBed.createComponent<CollapsibleHost>>;

  const el = (selector: string): HTMLElement =>
    (host.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  const sep = (): HTMLElement => el('[role="separator"]');
  const start = (): HTMLElement => el('.wr-splitter__pane--start');
  const end = (): HTMLElement => el('.wr-splitter__pane--end');
  const key = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    sep().dispatchEvent(event);
    host.detectChanges();
    return event;
  };
  const doubleClick = (): void => {
    sep().dispatchEvent(new MouseEvent('dblclick', { bubbles: true }));
    host.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    host = TestBed.createComponent(CollapsibleHost);
    host.detectChanges();
  });

  afterEach(() => host.destroy());

  it('shuts the pane on Enter and brings the position back on the next', () => {
    const event = key('Enter');

    expect(event.defaultPrevented).toBe(true);
    expect(host.componentInstance.collapsed()).toBe(true);
    expect([start().style.flexBasis, end().style.flexBasis]).toEqual(['0%', '100%']);
    expect(el('wr-splitter').classList.contains('wr-splitter--collapsed')).toBe(true);
    // The bound value is untouched, which is what the reopen restores.
    expect(host.componentInstance.split()).toBe(30);

    key('Enter');

    expect(host.componentInstance.collapsed()).toBe(false);
    expect([start().style.flexBasis, end().style.flexBasis]).toEqual(['30%', '70%']);
    expect(sep().getAttribute('aria-valuenow')).toBe('30');
    expect(el('wr-splitter').classList.contains('wr-splitter--collapsed')).toBe(false);
  });

  it('toggles on a double-click of the divider', () => {
    doubleClick();
    expect(host.componentInstance.collapsed()).toBe(true);
    expect(start().style.flexBasis).toBe('0%');

    doubleClick();
    expect(host.componentInstance.collapsed()).toBe(false);
    expect(start().style.flexBasis).toBe('30%');
  });

  it('reports the collapsed edge, inside a range widened to hold it', () => {
    key('Enter');

    expect(sep().getAttribute('aria-valuenow')).toBe('0');
    expect(sep().getAttribute('aria-valuemin')).toBe('0');

    key('Enter');
    expect(sep().getAttribute('aria-valuemin')).toBe('20');
  });

  it('makes the shut pane inert, and only that pane', () => {
    expect(start().hasAttribute('inert')).toBe(false);

    key('Enter');

    expect(start().hasAttribute('inert')).toBe(true);
    expect(start().classList.contains('wr-splitter__pane--collapsed')).toBe(true);
    expect(end().hasAttribute('inert')).toBe(false);
    expect(sep().getAttribute('tabindex')).toBe('0');

    key('Enter');
    expect(start().hasAttribute('inert')).toBe(false);
    expect(start().classList.contains('wr-splitter__pane--collapsed')).toBe(false);
  });

  it('shuts the end pane when that is the collapsible one', () => {
    host.componentInstance.collapsible.set('end');
    host.componentInstance.collapsed.set(true);
    host.detectChanges();

    expect([start().style.flexBasis, end().style.flexBasis]).toEqual(['100%', '0%']);
    expect(sep().getAttribute('aria-valuenow')).toBe('100');
    expect(end().hasAttribute('inert')).toBe(true);
    expect(start().hasAttribute('inert')).toBe(false);
  });

  it('follows `collapsed` set from outside', () => {
    host.componentInstance.collapsed.set(true);
    host.detectChanges();
    expect(start().style.flexBasis).toBe('0%');

    host.componentInstance.collapsed.set(false);
    host.detectChanges();
    expect(start().style.flexBasis).toBe('30%');
  });

  it('keeps the position while shut, whatever the arrows and the pointer do', () => {
    key('Enter');

    key('ArrowRight');
    key('End');
    const divider = sep();
    divider.setPointerCapture = () => undefined;
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0 });
    Object.defineProperty(down, 'isPrimary', { value: true });
    divider.dispatchEvent(down);
    divider.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150 }));
    host.detectChanges();

    expect(host.componentInstance.split()).toBe(30);
    expect(host.componentInstance.collapsed()).toBe(true);
  });

  it('keeps the position through the jitter of a double-click, and drags past it', () => {
    el('wr-splitter').getBoundingClientRect = (): DOMRect => ({
      left: 0,
      right: 200,
      width: 200,
      top: 0,
      bottom: 100,
      height: 100,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
    const divider = sep();
    divider.setPointerCapture = () => undefined;
    divider.releasePointerCapture = () => undefined;
    const down = new MouseEvent('pointerdown', { bubbles: true, cancelable: true, button: 0, clientX: 100 });
    Object.defineProperty(down, 'isPrimary', { value: true });
    divider.dispatchEvent(down);
    divider.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 101 }));
    host.detectChanges();
    expect(divider.getAttribute('aria-valuenow')).toBe('30');
    expect(start().style.flexBasis).toBe('30%');

    divider.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: 150 }));
    host.detectChanges();
    expect(divider.getAttribute('aria-valuenow')).toBe('75');
    expect(start().style.flexBasis).toBe('75%');
  });

  it('does not toggle a disabled splitter from the divider', () => {
    host.componentInstance.disabled.set(true);
    host.detectChanges();

    key('Enter');
    doubleClick();

    expect(host.componentInstance.collapsed()).toBe(false);
  });

  it('changes nothing without `collapsible`', () => {
    host.componentInstance.collapsible.set(null);
    host.detectChanges();

    const event = key('Enter');
    doubleClick();

    expect(event.defaultPrevented).toBe(false);
    expect(host.componentInstance.collapsed()).toBe(false);

    // Even a `collapsed` written from outside shuts nothing.
    host.componentInstance.collapsed.set(true);
    host.detectChanges();

    expect([start().style.flexBasis, end().style.flexBasis]).toEqual(['30%', '70%']);
    expect(sep().getAttribute('aria-valuenow')).toBe('30');
    expect(sep().getAttribute('aria-valuemin')).toBe('20');
    expect(start().hasAttribute('inert')).toBe(false);
    expect(el('wr-splitter').classList.contains('wr-splitter--collapsed')).toBe(false);

    key('ArrowRight');
    expect(host.componentInstance.split()).toBe(31);
  });
});

describe('WrSplitter divider strip', () => {
  it('takes only its line between the panes', { timeout: COMPILE_TIMEOUT }, () => {
    const css = compileSass("@use 'splitter/styles';").replace(/\s+/g, ' ');
    const overhang = 'calc((var(--wr-splitter-divider-line-size) - var(--wr-splitter-divider-size)) / 2)';

    expect(css).toContain(`.wr-splitter--horizontal > .wr-splitter__divider { margin-inline: ${overhang};`);
    expect(css).toContain(`.wr-splitter--vertical > .wr-splitter__divider { margin-block: ${overhang};`);
  });

  it('stays whole inside the host at either edge', () => {
    fixture = TestBed.createComponent(Host);
    const edges = (): string[] => [...divider().classList].filter(name => name.includes('--at-'));

    fixture.detectChanges();
    expect(edges()).toEqual([]);

    fixture.componentInstance.split.set(0);
    fixture.detectChanges();
    expect(edges()).toEqual(['wr-splitter__divider--at-start']);

    fixture.componentInstance.split.set(100);
    fixture.detectChanges();
    expect(edges()).toEqual(['wr-splitter__divider--at-end']);
  });
});

@Component({
  imports: [WrSplitter],
  template: `
    <wr-splitter [orientation]="outer()">
      <div wrSplitterStart>nav</div>
      <wr-splitter wrSplitterEnd [orientation]="inner()">
        <div wrSplitterStart>top</div>
        <div wrSplitterEnd>bottom</div>
      </wr-splitter>
    </wr-splitter>
  `,
})
class NestedHost {
  readonly outer = signal<'horizontal' | 'vertical'>('horizontal');
  readonly inner = signal<'horizontal' | 'vertical'>('vertical');
}

describe('a WrSplitter inside a pane of another', () => {
  it(
    'gives each divider its own axis alone',
    async () => {
      const css = compileSass(`@use 'splitter/styles';`);
      const fixture = TestBed.createComponent(NestedHost);
      const divider = async (): Promise<Map<string, string>> => {
        await fixture.whenStable();
        const inner = (fixture.nativeElement as HTMLElement).querySelector('wr-splitter wr-splitter')!;
        return matchedDeclarations(css, inner.querySelector(':scope > .wr-splitter__divider')!);
      };

      const level = await divider();
      expect(level.get('cursor')).toBe('row-resize');
      expect(level.has('width')).toBe(false);
      expect(level.has('margin-inline')).toBe(false);

      fixture.componentInstance.outer.set('vertical');
      fixture.componentInstance.inner.set('horizontal');
      const upright = await divider();
      expect(upright.get('cursor')).toBe('col-resize');
      expect(upright.has('height')).toBe(false);
      expect(upright.has('margin-block')).toBe(false);
      fixture.destroy();
    },
    COMPILE_TIMEOUT
  );
});
