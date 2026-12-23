import { Component, type Provider, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import type { WrColor } from 'ngwr/theme';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrButton } from './button';
import { WrButtonGroup } from './button-group';
import { WR_BUTTON_SIZE } from './tokens';
import type { WrButtonIconPosition, WrButtonShape, WrButtonSize } from './types';

@Component({
  imports: [WrButton],
  template: `
    <wr-btn [disabled]="disabled()" [loading]="loading()" (click)="clicks.set(clicks() + 1)">Delete</wr-btn>
    <button type="button" wr-btn [disabled]="disabled()">Save</button>
  `,
})
class Host {
  readonly disabled = signal(false);
  readonly loading = signal(false);
  readonly clicks = signal(0);
}

/**
 * `wr-btn` has two host forms and they need opposite treatment. On a native
 * `<button>` the browser supplies the role, the tab stop, Enter/Space and the
 * disabled semantics. On the `<wr-btn>` ELEMENT — documented as first-class and
 * used by the pagination, event-calendar and popconfirm chrome — it supplies
 * none of them, so the component has to.
 *
 * That gap was measured, not guessed: in Chromium against the built site, the
 * whole `wr-pagination` subtree contained ZERO focusable nodes and sixty Tab
 * presses never entered it. axe reports nothing, because an unknown element
 * with no role is not an interactive control to it.
 */
describe('WrButton', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const element = (): HTMLElement => root().querySelector<HTMLElement>('wr-btn')!;
  const native = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('button[wr-btn]')!;

  const press = (key: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
    element().dispatchEvent(event);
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

  describe('the <wr-btn> element form', () => {
    it('announces as a button and takes a tab stop', () => {
      expect(element().getAttribute('role')).toBe('button');
      expect(element().getAttribute('tabindex')).toBe('0');
    });

    it('activates on Enter and on Space', () => {
      press('Enter');
      expect(fixture.componentInstance.clicks()).toBe(1);

      press(' ');
      expect(fixture.componentInstance.clicks()).toBe(2);
    });

    it('swallows Space so the page does not scroll under the user', () => {
      expect(press(' ').defaultPrevented).toBe(true);
    });

    it('leaves other keys to the page', () => {
      const event = press('a');
      expect([event.defaultPrevented, fixture.componentInstance.clicks()]).toEqual([false, 0]);
    });

    it('leaves the tab order and says it is unavailable while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      // `disabled` is inert on a custom element — it styles, it does not
      // disable — so the state has to reach AT through `aria-disabled`, and
      // the control has to leave the tab order by dropping its `tabindex`.
      expect(element().getAttribute('tabindex')).toBeNull();
      expect(element().getAttribute('aria-disabled')).toBe('true');
    });

    it('does not activate from the keyboard while disabled', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      press('Enter');
      expect(fixture.componentInstance.clicks()).toBe(0);
    });

    it('goes unavailable while loading too', () => {
      fixture.componentInstance.loading.set(true);
      fixture.detectChanges();

      expect(element().getAttribute('aria-disabled')).toBe('true');
      expect(element().getAttribute('aria-busy')).toBe('true');

      press('Enter');
      expect(fixture.componentInstance.clicks()).toBe(0);
    });
  });

  describe('the native host form', () => {
    it('adds no role or tabindex of its own', () => {
      // A <button> already IS a button. Stamping `role="button"` and
      // `tabindex="0"` on it is noise at best, and a `tabindex` would override
      // the browser's own handling of the disabled state at worst.
      expect(native().getAttribute('role')).toBeNull();
      expect(native().getAttribute('tabindex')).toBeNull();
    });

    it('leaves Enter and Space to the browser', () => {
      const clicked = vi.fn();
      native().addEventListener('click', clicked);

      native().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
      fixture.detectChanges();

      // jsdom does not synthesise the click a real browser would, which is the
      // point: nothing in the component fired one either, so the native path is
      // untouched rather than doubled.
      expect(clicked).not.toHaveBeenCalled();
    });

    it('disables natively', () => {
      fixture.componentInstance.disabled.set(true);
      fixture.detectChanges();

      expect(native().hasAttribute('disabled')).toBe(true);
      expect(native().getAttribute('aria-disabled')).toBeNull();
    });
  });

  it('carries the public BEM classes on both forms', () => {
    expect(element().className).toContain('wr-btn');
    expect(native().className).toContain('wr-btn');
  });
});

/**
 * The assertions read the CLASS LIST rather than the inputs, because the
 * `wr-btn--*` modifiers are public API and one `computed()` builds all of them,
 * so a read left on the wrong signal shows up here as a missing class.
 */
@Component({
  imports: [WrButton],
  template: `
    <wr-btn>Element</wr-btn>
    <button type="button" wr-btn>Native</button>
    <a wr-btn>Link</a>
    <wr-btn id="bound" [size]="size()" [shape]="shape()" [color]="color()">Bound</wr-btn>
  `,
})
class ModifierHost {
  readonly size = signal<WrButtonSize>('md');
  readonly shape = signal<WrButtonShape | null>(null);
  readonly color = signal<WrColor | null>(null);
}

describe('WrButton modifiers', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<ModifierHost>>;

  const mount = (): ModifierHost => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ModifierHost);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  /** Sorted so an assertion pins the set of modifiers, not the order they are built in. */
  const classesOf = (selector: string): string[] => {
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
    return [...el.classList].sort();
  };

  afterEach(() => fixture.destroy());

  it('emits no modifier for the defaults, on every host shape', () => {
    mount();

    // `md` + `rounded` + no intent emit no modifier at all.
    expect(classesOf('wr-btn')).toEqual(['wr-btn']);
    expect(classesOf('button[wr-btn]')).toEqual(['wr-btn']);
    expect(classesOf('a[wr-btn]')).toEqual(['wr-btn']);
    // A bound `md` and a bound `null` shape / colour are the same as binding nothing.
    expect(classesOf('#bound')).toEqual(['wr-btn']);
  });

  it('turns bound values into modifiers', () => {
    const host = mount();
    host.size.set('sm');
    host.shape.set('squircle');
    host.color.set('danger');
    fixture.detectChanges();

    expect(classesOf('#bound')).toEqual(['wr-btn', 'wr-btn--danger', 'wr-btn--sm', 'wr-btn--squircle']);
  });

  it('drops the modifiers when a binding goes back to the default', () => {
    const host = mount();
    host.size.set('lg');
    host.shape.set('pill');
    fixture.detectChanges();
    expect(classesOf('#bound')).toEqual(['wr-btn', 'wr-btn--lg', 'wr-btn--pill']);

    host.size.set('md');
    host.shape.set('rounded');
    fixture.detectChanges();
    expect(classesOf('#bound')).toEqual(['wr-btn']);
  });
});

@Component({
  imports: [WrButton, WrButtonGroup],
  template: `
    <wr-btn id="unset">Unset</wr-btn>
    <wr-btn id="own" size="sm">Own</wr-btn>
    <wr-btn id="mid" size="md">Explicit md</wr-btn>
    <wr-btn id="bound" [size]="size()">Bound</wr-btn>
    <wr-btn-group [shape]="shape()">
      <wr-btn id="grouped" shape="squircle">Grouped</wr-btn>
    </wr-btn-group>
  `,
})
class SizeHost {
  readonly size = signal<WrButtonSize | null>(null);
  readonly shape = signal<WrButtonShape | null>('pill');
}

describe('WrButton default size from a container', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<SizeHost>>;

  const mount = (providers: Provider[] = []): SizeHost => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers });
    fixture = TestBed.createComponent(SizeHost);
    fixture.detectChanges();
    return fixture.componentInstance;
  };

  const classesOf = (id: string): string[] => {
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;
    return [...el.classList].sort();
  };

  afterEach(() => fixture.destroy());

  it('is md with no extra class outside a container', () => {
    mount();

    expect(classesOf('unset')).toEqual(['wr-btn']);
    expect(classesOf('bound')).toEqual(['wr-btn']);
    expect(classesOf('own')).toEqual(['wr-btn', 'wr-btn--sm']);
  });

  it('takes the size the container provides, and its own size wins', () => {
    mount([{ provide: WR_BUTTON_SIZE, useValue: () => 'lg' }]);

    expect(classesOf('unset')).toEqual(['wr-btn', 'wr-btn--lg']);
    expect(classesOf('own')).toEqual(['wr-btn', 'wr-btn--sm']);
    expect(classesOf('mid')).toEqual(['wr-btn']);
  });

  it('goes back to the size of the container when its own is unset again', () => {
    const host = mount([{ provide: WR_BUTTON_SIZE, useValue: () => 'lg' }]);
    host.size.set('sm');
    fixture.detectChanges();
    expect(classesOf('bound')).toEqual(['wr-btn', 'wr-btn--sm']);

    host.size.set(null);
    fixture.detectChanges();
    expect(classesOf('bound')).toEqual(['wr-btn', 'wr-btn--lg']);
  });

  it('follows a container whose size is a signal', () => {
    const size = signal<WrButtonSize | null>('sm');
    mount([{ provide: WR_BUTTON_SIZE, useValue: size }]);
    expect(classesOf('unset')).toEqual(['wr-btn', 'wr-btn--sm']);

    size.set(null);
    fixture.detectChanges();
    expect(classesOf('unset')).toEqual(['wr-btn']);
  });

  it('keeps the shape of a wr-btn-group over the shape of its buttons', () => {
    const host = mount([{ provide: WR_BUTTON_SIZE, useValue: () => 'lg' }]);
    expect(classesOf('grouped')).toEqual(['wr-btn', 'wr-btn--lg', 'wr-btn--pill']);

    host.shape.set(null);
    fixture.detectChanges();
    expect(classesOf('grouped')).toEqual(['wr-btn', 'wr-btn--lg']);
  });
});

@Component({
  imports: [WrButton],
  template: `
    <button id="save" type="button" wr-btn [loading]="loading()">Save</button>
    <wr-btn id="element" [loading]="loading()">Element</wr-btn>
    <button id="nodisable" type="button" wr-btn [loading]="loading()" [disabledWhenLoading]="false">Go</button>
    <input id="elsewhere" />
  `,
})
class LoadingHost {
  readonly loading = signal(false);
}

/**
 * A button that goes `[loading]` takes `disabledWhenLoading` with it by default,
 * and a disabled element cannot hold focus — the browser runs the unfocusing
 * steps and, with nothing else nominated, the caret lands on `<body>`. So a
 * keyboard user who pressed Enter on "Save" is left nowhere: the next Tab
 * restarts from the top of the document, and a screen reader announces neither
 * the wait nor its end, because the element they were on has left the a11y tree.
 *
 * **What these specs have to stub, and why.** jsdom does none of that: a
 * disabled element keeps focus, and `blur()` on it is a no-op, because jsdom
 * refuses to unfocus something it does not consider a focusable area. So
 * `orphanFocus()` below moves the caret to `<body>` the way the browser would,
 * through an element jsdom will let go of. Without it every assertion here would
 * pass on a component that does nothing at all — focus would never have moved.
 *
 * Browsers also disagree about whether disabling fires `blur` on the way out, so
 * both readings are covered: `orphanFocus()` alone is the silent browser, and
 * the case that dispatches a `blur` first is the one that announces it.
 */
describe('WrButton focus across a loading cycle', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<LoadingHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const el = (id: string): HTMLElement => root().querySelector<HTMLElement>(`#${id}`)!;

  const load = async (on: boolean): Promise<void> => {
    fixture.componentInstance.loading.set(on);
    await fixture.whenStable();
  };

  /**
   * Leave the caret on `<body>`, the way a browser does when the element under
   * it stops being focusable. Routed through a plain `<input>` because jsdom
   * will not unfocus a disabled element — `blur()` on one does nothing at all,
   * which is precisely the state these specs need to reproduce.
   */
  const orphanFocus = (): void => {
    const proxy = el('elsewhere');
    proxy.focus();
    proxy.blur();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(LoadingHost);
    // Attached, or `focus()` moves nothing: an element outside the document
    // cannot be the active one, and every assertion here would read `<body>`.
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    fixture.destroy();
  });

  it('hands focus back to the native button when loading ends', async () => {
    const button = el('save');
    button.focus();
    expect(document.activeElement).toBe(button);

    await load(true);
    expect(button.hasAttribute('disabled')).toBe(true);
    orphanFocus();
    expect(document.activeElement).toBe(document.body);

    await load(false);

    expect(document.activeElement).toBe(button);
  });

  it('hands it back on a browser that announces the blur', async () => {
    // The other reading of the same moment: some browsers fire `blur` on the
    // element as they unfocus it, and that blur must not be mistaken for the
    // user walking away — it is the browser taking the caret, not them giving
    // it up.
    const button = el('save');
    button.focus();

    await load(true);
    button.dispatchEvent(new FocusEvent('blur'));
    orphanFocus();

    await load(false);

    expect(document.activeElement).toBe(button);
  });

  it('hands it back to the <wr-btn> element form too', async () => {
    // The element form loses its `tabindex` rather than gaining `disabled`, and
    // a focused element whose tab stop is removed is unfocused the same way.
    const button = el('element');
    button.focus();

    await load(true);
    expect(button.hasAttribute('tabindex')).toBe(false);
    orphanFocus();

    await load(false);

    expect(document.activeElement).toBe(button);
    expect(button.getAttribute('tabindex')).toBe('0');
  });

  it('leaves the caret where the user moved it during the request', async () => {
    // The counterpart, and the reason this is not just an unconditional
    // `focus()`: someone who tabbed on while the request was in flight must not
    // be yanked back to a button they have finished with.
    const button = el('save');
    button.focus();

    await load(true);
    orphanFocus();
    const elsewhere = el('elsewhere');
    elsewhere.focus();

    await load(false);

    expect(document.activeElement).toBe(elsewhere);
  });

  it('does not hand it back on the NEXT cycle either, once it is someone else’s', async () => {
    // The flag has to be given up, not merely skipped: a button that quietly
    // kept "I had focus" would reclaim the caret from `<body>` on a later
    // request the user was nowhere near.
    const button = el('save');
    const elsewhere = el('elsewhere');
    button.focus();

    await load(true);
    orphanFocus();
    elsewhere.focus();
    await load(false);

    elsewhere.blur();
    expect(document.activeElement).toBe(document.body);
    await load(true);
    await load(false);

    expect(document.activeElement).toBe(document.body);
  });

  it('does not reach for focus it never had', async () => {
    const elsewhere = el('elsewhere');
    elsewhere.focus();

    await load(true);
    await load(false);

    expect(document.activeElement).toBe(elsewhere);
  });

  it('stays put when loading is not what disables it', async () => {
    // `[disabledWhenLoading]="false"` keeps the button enabled, so nothing
    // blurs it and there is nothing to hand back — the workaround consumers
    // reached for still behaves exactly as it did.
    const button = el('nodisable');
    button.focus();

    await load(true);

    expect(button.hasAttribute('disabled')).toBe(false);
    expect(document.activeElement).toBe(button);
  });
});

/**
 * The one thing about this component that reads as a bug and is a platform
 * rule: `<wr-btn>` does not submit a form. No custom element does — HTML submits
 * for `<button>`, `<input type="submit">` and `<input type="image">`, and the
 * element form is none of those. It carries `role="button"`, so it is a button
 * to assistive tech and to a click handler, and still not a submit button, which
 * is exactly the gap that lets a Save button ship doing nothing. There is no
 * `type` input for the same reason: it would read as a fix.
 */
describe('WrButton and form submission', () => {
  @Component({
    imports: [WrButton],
    template: `
      <form (submit)="submits.set(submits() + 1); $event.preventDefault()">
        <input name="q" />
        <wr-btn id="element">Element</wr-btn>
        <wr-btn id="typed" type="submit">Typed</wr-btn>
        <button wr-btn id="native" type="submit">Native</button>
      </form>
    `,
  })
  class FormHost {
    readonly submits = signal(0);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<FormHost>>;
  const el = (id: string): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(FormHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('does not submit from the custom-element form, however button-like it looks', () => {
    expect(el('element').getAttribute('role')).toBe('button');

    el('element').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.submits()).toBe(0);
  });

  it('submits from the native form, which is what the docs send people to', () => {
    el('native').click();
    fixture.detectChanges();

    expect(fixture.componentInstance.submits()).toBe(1);
  });

  it('is not rescued by a static `type="submit"`, which is the whole trap', () => {
    // There is no `type` input, so this lands on the custom element as a plain
    // DOM attribute: no template error, no console warning, and no submit. The
    // attribute is right there in the inspector, which is what makes someone
    // believe the button is wired and go looking at the handler instead.
    const typed = el('typed');
    expect(typed.getAttribute('type')).toBe('submit');

    typed.click();
    fixture.detectChanges();

    expect(fixture.componentInstance.submits()).toBe(0);
  });
});

/**
 * Every documented `[shape]` and `[iconPosition]`, driven once each. Both land
 * as BEM modifiers, and `iconPosition` only emits when the button HAS an
 * adornment — so the host below carries an icon, or the class would be absent
 * for a reason that has nothing to do with the input.
 */
describe('WrButton emits a modifier for every documented shape and icon position', () => {
  @Component({
    imports: [WrButton],
    template: `<wr-btn [shape]="shape()" icon="check" [iconPosition]="iconPosition()">Save</wr-btn>`,
  })
  class ShapeHost {
    readonly shape = signal<WrButtonShape>('rounded');
    readonly iconPosition = signal<WrButtonIconPosition>('start');
  }

  const SHAPES: readonly WrButtonShape[] = ['rounded', 'pill', 'squircle'];
  const POSITIONS: readonly WrButtonIconPosition[] = ['start', 'end'];
  let fixture: ReturnType<typeof TestBed.createComponent<ShapeHost>>;
  const host = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector('wr-btn')!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(ShapeHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  // `rounded` is the default and deliberately emits NO modifier — the base
  // class already carries its styling, and `resolvedShape` falls back to it.
  // Asserting a class for it would pin a contract the component does not make.
  it.each(SHAPES)('shape %s', shape => {
    fixture.componentInstance.shape.set(shape);
    fixture.detectChanges();
    if (shape === 'rounded') expect(host().className).not.toMatch(/wr-btn--(pill|squircle)/);
    else expect(host().classList).toContain(`wr-btn--${shape}`);
  });

  it.each(POSITIONS)('iconPosition %s', position => {
    fixture.componentInstance.iconPosition.set(position);
    fixture.detectChanges();
    expect(host().classList).toContain(`wr-btn--icon-${position}`);
  });
});

/**
 * `<a wr-btn>` is a native element with a role of its own, so it needs no role
 * stamped on it — but `disabled` is as inert on a link as on a custom element. A
 * disabled or loading link kept its tab stop, was announced as an enabled link
 * and followed its `href` on Enter; only the mouse was stopped, by CSS.
 */
describe('WrButton on a link', () => {
  @Component({
    imports: [WrButton],
    template: `
      <a wr-btn href="#next" [disabled]="disabled()" [loading]="loading()" (click)="clicks.set(clicks() + 1)">Next</a>
    `,
  })
  class LinkHost {
    readonly disabled = signal(false);
    readonly loading = signal(false);
    readonly clicks = signal(0);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<LinkHost>>;
  const link = (): HTMLAnchorElement => (fixture.nativeElement as HTMLElement).querySelector('a')!;
  const set = (patch: { disabled?: boolean; loading?: boolean }): void => {
    if (patch.disabled !== undefined) fixture.componentInstance.disabled.set(patch.disabled);
    if (patch.loading !== undefined) fixture.componentInstance.loading.set(patch.loading);
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(LinkHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('leaves an enabled link alone', () => {
    expect(link().getAttribute('role')).toBeNull();
    expect(link().getAttribute('tabindex')).toBeNull();
    expect(link().getAttribute('aria-disabled')).toBeNull();

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link().dispatchEvent(click);
    expect([click.defaultPrevented, fixture.componentInstance.clicks()]).toEqual([false, 1]);
  });

  it.each([{ disabled: true }, { loading: true }])('leaves the tab order and says it is unavailable (%o)', state => {
    set(state);

    expect(link().getAttribute('tabindex')).toBe('-1');
    expect(link().getAttribute('aria-disabled')).toBe('true');
    // Still a link, not a button: no role is stamped on it.
    expect(link().getAttribute('role')).toBeNull();
  });

  it('does not follow its href on Enter while disabled', () => {
    set({ disabled: true });

    const enter = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
    link().dispatchEvent(enter);

    expect(enter.defaultPrevented).toBe(true);
  });

  it('activates nothing while disabled: no navigation and no click listener', () => {
    set({ disabled: true });

    const click = new MouseEvent('click', { bubbles: true, cancelable: true });
    link().dispatchEvent(click);

    expect(click.defaultPrevented).toBe(true);
    expect(fixture.componentInstance.clicks()).toBe(0);
  });

  it('gives the tab stop back when it is enabled again', () => {
    set({ disabled: true });
    set({ disabled: false });

    expect(link().getAttribute('tabindex')).toBeNull();
    expect(link().getAttribute('aria-disabled')).toBeNull();
  });
});

/**
 * A loading button keeps its own name. The spinner is a `role="status"` region named
 * "Loading", and with the label at `visibility: hidden` — which takes it out of the
 * accessibility tree — the spinner became the name of every loading button on a
 * page.
 */
describe('WrButton while loading', () => {
  @Component({
    imports: [WrButton],
    template: `<button type="button" wr-btn loading>Saving</button>`,
  })
  class SavingHost {}

  it('keeps the spinner out of the name and says it is busy instead', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(SavingHost);
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('wr-spinner')!.getAttribute('aria-hidden')).toBe('true');
    expect(root.querySelector('button')!.getAttribute('aria-busy')).toBe('true');
    fixture.destroy();
  });
});

/**
 * What the stylesheet promises that jsdom cannot show — it has no cascade from a
 * sheet — held against the COMPILED CSS. `sass` is resolved through `@angular/build`,
 * as `theme/sass-entry.spec.ts` does.
 */
describe('WrButton stylesheet', () => {
  const css = compileSass("@use 'button/styles';").replace(/\/\*[\s\S]*?\*\//g, '');
  /** The declarations of the rule whose selector is exactly `selector`. */
  const rule = (selector: string): string =>
    new RegExp(`(?:^|\\n)${selector.replace(/[.()>:]/g, m => `\\${m}`)}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';

  it('hides a loading label from sight only, never from the accessibility tree', () => {
    const label = rule('.wr-btn--loading .wr-btn__label');
    expect(label).toMatch(/opacity:\s*0/);
    expect(label).not.toMatch(/visibility:\s*hidden/);
  });

  it('draws the seam between filled group members on the inline-end edge in both directions', () => {
    // `box-shadow` offsets are physical, so one declaration put the seam on the
    // group's outer edge under RTL and left the two buttons fused.
    const seam = '.wr-btn-group > .wr-btn--primary:not(.wr-btn--outlined):not(.wr-btn--ghost):not(:last-child)';
    // A theme may give the whole shadow instead; without one the seam stands.
    expect(rule(seam)).toMatch(/box-shadow:\s*var\(--wr-btn-group-segment-shadow, inset -1px 0 0/);
    expect(rule(`${seam}:dir(rtl)`)).toMatch(/box-shadow:\s*var\(--wr-btn-group-segment-shadow, inset 1px 0 0/);
  });

  it('eases transform with the others and never transitions the focus ring', () => {
    // `smooth-br` splits the base rule in two, so the declaration is looked for in
    // every `.wr-btn` block rather than the first.
    const declared = [...css.matchAll(/(?:^|\n)\.wr-btn\s*\{([^}]*)\}/g)].flatMap(m =>
      [...m[1].matchAll(/transition:([^;]*);/g)].map(t => t[1])
    );
    expect(declared).toHaveLength(1);
    const entries = declared[0].split(',').map(entry => {
      const [property, ...timing] = entry.trim().split(/\s+/);
      return { property, timing: timing.join(' ') };
    });
    const properties = entries.map(e => e.property);
    expect(properties).toContain('transform');
    expect(properties).not.toContain('all');
    expect(properties).not.toContain('box-shadow');
    expect(properties.filter(p => p.startsWith('outline'))).toEqual([]);
    expect(entries.every(e => e.timing === 'var(--wr-transition-base)')).toBe(true);
  });
});

describe('WrButton ghost', () => {
  @Component({
    imports: [WrButton],
    template: `
      <button type="button" wr-btn ghost>Plain</button>
      <button type="button" wr-btn color="primary" ghost size="sm" shape="pill" [block]="true" [loading]="true">
        Busy
      </button>
      <wr-btn ghost [disabled]="true">Off</wr-btn>
      <wr-btn ghost icon="add" aria-label="Add" />
      <button type="button" wr-btn>Solid</button>
    `,
  })
  class GhostHost {}

  const css = compileSass("@use 'button/styles';").replace(/\/\*[\s\S]*?\*\//g, '');
  /** The declarations of the first rule whose selector list STARTS with `selector`. */
  const rule = (selector: string): string =>
    new RegExp(`(?:^|\\n)${selector.replace(/[.:]/g, m => `\\${m}`)}(?=[,\\s{])[^{]*\\{([^}]*)\\}`).exec(css)?.[1] ??
    '';

  let root: HTMLElement;

  beforeEach(() => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(GhostHost);
    fixture.detectChanges();
    root = fixture.nativeElement as HTMLElement;
  });

  it('adds one modifier and leaves the other modes alone', () => {
    const [plain, busy, off, iconOnly, solid] = Array.from(root.querySelectorAll<HTMLElement>('.wr-btn'));
    expect(plain.classList.contains('wr-btn--ghost')).toBe(true);
    expect(solid.classList.contains('wr-btn--ghost')).toBe(false);
    for (const cls of ['wr-btn--primary', 'wr-btn--sm', 'wr-btn--pill', 'wr-btn--block', 'wr-btn--loading']) {
      expect(busy.classList.contains(cls)).toBe(true);
    }
    expect(busy.classList.contains('wr-btn--ghost')).toBe(true);
    expect(busy.getAttribute('aria-busy')).toBe('true');
    expect(off.getAttribute('aria-disabled')).toBe('true');
    expect(off.classList.contains('wr-btn--ghost')).toBe(true);
    expect(iconOnly.querySelector('.wr-btn__label')?.textContent?.trim()).toBe('');
    expect(iconOnly.classList.contains('wr-btn--ghost')).toBe(true);
  });

  it('paints no fill and no border at rest, with a tint on hover and press', () => {
    const base = rule('.wr-btn--ghost');
    expect(base).toMatch(/--wr-btn-bg:\s*transparent/);
    expect(base).toMatch(/--wr-btn-border:\s*transparent/);
    expect(rule('.wr-btn--ghost:hover')).toMatch(/--wr-btn-bg:\s*var\(--wr-btn-ghost-bg-hover\)/);
    expect(rule('.wr-btn--ghost:active')).toMatch(/--wr-btn-bg:\s*var\(--wr-btn-ghost-bg-active\)/);
  });

  it('tints from the intent and reads the label as -ink', () => {
    const colored = rule('.wr-btn--primary.wr-btn--ghost');
    expect(colored).toMatch(
      /--wr-btn-ghost-bg-hover:\s*color-mix\(in srgb, var\(--wr-color-primary\) 12%, transparent\)/
    );
    expect(colored).toMatch(/--wr-btn-color:\s*var\(--wr-color-primary-ink\)/);
    expect(colored).toMatch(/--wr-btn-bg:\s*transparent/);
    expect(rule('.wr-btn--primary.wr-btn--ghost:hover')).toMatch(/--wr-btn-bg:\s*var\(--wr-btn-ghost-bg-hover\)/);
  });
});

describe('WrButton pressed', () => {
  @Component({
    imports: [WrButton],
    template: `
      <button type="button" wr-btn id="plain">Plain</button>
      <button type="button" wr-btn id="toggle" [(pressed)]="on" [disabled]="off()">Bold</button>
      <wr-btn id="el" [(pressed)]="on">Bold</wr-btn>
      <a wr-btn id="link" [pressed]="true">Link</a>
    `,
  })
  class PressedHost {
    readonly on = signal<boolean | undefined>(false);
    readonly off = signal(false);
  }

  let fixture: ReturnType<typeof TestBed.createComponent<PressedHost>>;
  const get = (id: string): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(PressedHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('adds nothing while pressed is undefined', () => {
    get('plain').click();
    fixture.detectChanges();
    expect(get('plain').hasAttribute('aria-pressed')).toBe(false);
    expect(get('plain').classList.contains('wr-btn--pressed')).toBe(false);
  });

  it('reflects true and false', () => {
    expect(get('toggle').getAttribute('aria-pressed')).toBe('false');
    expect(get('toggle').classList.contains('wr-btn--pressed')).toBe(false);
    fixture.componentInstance.on.set(true);
    fixture.detectChanges();
    expect(get('toggle').getAttribute('aria-pressed')).toBe('true');
    expect(get('toggle').classList.contains('wr-btn--pressed')).toBe(true);
  });

  it('flips on click and emits pressedChange', () => {
    get('toggle').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.on()).toBe(true);
    expect(get('toggle').getAttribute('aria-pressed')).toBe('true');
    get('el').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.on()).toBe(false);
  });

  it('does not flip while disabled', () => {
    fixture.componentInstance.off.set(true);
    fixture.detectChanges();
    get('toggle').click();
    fixture.detectChanges();
    expect(fixture.componentInstance.on()).toBe(false);
  });

  it('gives an anchor host no aria-pressed', () => {
    expect(get('link').hasAttribute('aria-pressed')).toBe(false);
    expect(get('link').classList.contains('wr-btn--pressed')).toBe(false);
  });
});

describe('WrButton pressed with a consumer aria-pressed', () => {
  @Component({
    imports: [WrButton],
    template: `<button type="button" wr-btn id="b" aria-pressed="mixed" [pressed]="on()">B</button>`,
  })
  class MixedHost {
    readonly on = signal<boolean | undefined>(undefined);
  }

  it('gives the consumer value back when toggle mode ends', () => {
    const fixture = TestBed.createComponent(MixedHost);
    fixture.detectChanges();
    const el = (fixture.nativeElement as HTMLElement).querySelector('#b')!;
    expect(el.getAttribute('aria-pressed')).toBe('mixed');
    fixture.componentInstance.on.set(true);
    fixture.detectChanges();
    expect(el.getAttribute('aria-pressed')).toBe('true');
    fixture.componentInstance.on.set(undefined);
    fixture.detectChanges();
    expect(el.getAttribute('aria-pressed')).toBe('mixed');
  });
});
