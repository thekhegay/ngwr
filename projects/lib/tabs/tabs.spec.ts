import { type Direction, Directionality } from '@angular/cdk/bidi';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router, RouterOutlet } from '@angular/router';

import { Subject } from 'rxjs';

import { provideWrIcons, wrSvgIcon } from 'ngwr/icon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { compileSass, matchedDeclarations } from '../spec-sass';

import { WrTabsRouting } from './router/tabs-routing';
import { WrTab } from './tab';
import { WrTabs } from './tabs';

/**
 * The pattern for a component spec here: a tiny host that uses the component
 * the way a consumer would, and assertions against the RENDERED DOM — roles,
 * ARIA state and the `.wr-*` classes. Those classes are public API, so a test
 * that pokes at component internals instead would pass straight through the
 * kind of change that actually breaks people.
 */
@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [(active)]="active">
      <wr-tab title="One" key="one">Panel one</wr-tab>
      <wr-tab title="Two" key="two">Panel two</wr-tab>
      <wr-tab title="Three" key="three" [disabled]="true">Panel three</wr-tab>
      <wr-tab title="Four" key="four">Panel four</wr-tab>
    </wr-tabs>
  `,
})
class Host {
  readonly active = signal<string | null>(null);
}

/**
 * Router mode: the ROUTE selects a tab, so nothing ever moves `active`.
 *
 * `WrTabsRouting` is the opt-in from `ngwr/tabs/router`: the symbol in `imports`
 * and the attribute on the element. `ngwr/tabs` itself names no
 * `@angular/router` symbol, which is what keeps a content strip free of it.
 */
@Component({
  imports: [WrTabs, WrTab, WrTabsRouting],
  template: `
    <wr-tabs wrTabsRouting>
      <wr-tab title="One" key="one" routerLink="/one" />
      <wr-tab title="Two" key="two" routerLink="/two" />
      <wr-tab title="Three" key="three" routerLink="/three" />
    </wr-tabs>
  `,
})
class RouterHost {}

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [(active)]="active">
      <wr-tab title="Behind a flag" key="first" [disabled]="true">Hidden</wr-tab>
      <wr-tab title="Second" key="second">Visible</wr-tab>
    </wr-tabs>
  `,
})
class DisabledFirstHost {
  readonly active = signal<string | null>(null);
}

describe('WrTabs', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const strip = (): HTMLElement => root().querySelector<HTMLElement>('[role="tablist"]')!;
  const tabs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tab"]')];
  const panel = (): HTMLElement | null => root().querySelector<HTMLElement>('[role="tabpanel"]');
  const selected = (): string | undefined =>
    tabs()
      .find(t => t.getAttribute('aria-selected') === 'true')
      ?.textContent?.trim();
  const key = (name: string): void => {
    strip().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  it('leaves modifier + arrow to the browser', () => {
    for (const init of [{ altKey: true }, { ctrlKey: true }, { metaKey: true }]) {
      const event = new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true, ...init });
      strip().dispatchEvent(event);
      fixture.detectChanges();

      expect(event.defaultPrevented).toBe(false);
      expect(selected()).toBe('One');
    }
  });

  it('renders one tab per <wr-tab>, in order', () => {
    expect(tabs().map(t => t.textContent?.trim())).toEqual(['One', 'Two', 'Three', 'Four']);
  });

  it('selects the first tab when nothing was bound', () => {
    expect(selected()).toBe('One');
    expect(fixture.componentInstance.active()).toBe('one');
  });

  it('keeps exactly one tab in the tab order — the roving tabindex', () => {
    // A tablist is one tab stop. Four reachable tabs would mean four.
    expect(tabs().filter(t => t.getAttribute('tabindex') === '0')).toHaveLength(1);
  });

  it('links each tab to its panel both ways', () => {
    const tab = tabs()[0];
    expect(tab.getAttribute('aria-controls')).toBe(panel()?.getAttribute('id'));
    expect(panel()?.getAttribute('aria-labelledby')).toBe(tab.getAttribute('id'));
  });

  it('renders only the active panel', () => {
    expect(root().querySelectorAll('[role="tabpanel"]')).toHaveLength(1);
    expect(panel()?.textContent).toContain('Panel one');
  });

  it('activates on click and writes back through the two-way binding', () => {
    tabs()[1].click();
    fixture.detectChanges();

    expect(selected()).toBe('Two');
    expect(fixture.componentInstance.active()).toBe('two');
    expect(panel()?.textContent).toContain('Panel two');
  });

  it('follows a change written from outside', () => {
    fixture.componentInstance.active.set('four');
    fixture.detectChanges();
    expect(selected()).toBe('Four');
  });

  it('moves with the arrow keys and wraps at both ends', () => {
    key('ArrowRight');
    expect(selected()).toBe('Two');

    key('ArrowLeft');
    expect(selected()).toBe('One');

    key('ArrowLeft');
    expect(selected()).toBe('Four');

    key('ArrowRight');
    expect(selected()).toBe('One');
  });

  it('asks for a visible ring on the tab an arrow moves to', () => {
    const header = tabs()[1];
    const focus = vi.spyOn(header, 'focus');

    key('ArrowRight');

    expect(focus).toHaveBeenCalledWith({ focusVisible: true });
    expect(document.activeElement).toBe(header);
  });

  it('seeds past a disabled first tab, so the strip keeps its tab stop', () => {
    // A feature behind a flag is usually the FIRST tab, and the seed used to
    // take `tabs[0]` whatever its state. The roving stop is
    // `tab === activeTab() && !tab.disabled()`, so seeding onto a disabled tab
    // gave the strip no `tabindex="0"` at all and took the whole widget out of
    // the tab order.
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const probe = TestBed.createComponent(DisabledFirstHost);
    probe.detectChanges();

    const buttons = [...(probe.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(buttons.map(b => b.getAttribute('tabindex'))).toEqual(['-1', '0']);
    expect(probe.componentInstance.active()).toBe('second');

    probe.destroy();
  });

  it('skips a disabled tab rather than landing on it', () => {
    fixture.componentInstance.active.set('two');
    fixture.detectChanges();

    key('ArrowRight');
    expect(selected()).toBe('Four');
  });

  it('jumps to the ends with Home and End', () => {
    key('End');
    expect(selected()).toBe('Four');

    key('Home');
    expect(selected()).toBe('One');
  });

  it('leaves other keys to the page', () => {
    const event = new KeyboardEvent('keydown', { key: 'a', bubbles: true, cancelable: true });
    strip().dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(selected()).toBe('One');
  });

  it('marks a disabled tab both natively and for assistive tech', () => {
    const disabled = tabs()[2];
    expect(disabled.classList.contains('wr-tabs__tab--disabled')).toBe(true);
    expect((disabled as HTMLButtonElement).disabled).toBe(true);
  });

  it('moves the tab stop to the first enabled tab while the active one is disabled', () => {
    // jsdom focuses a disabled button, so only the attribute tells the truth here.
    fixture.componentInstance.active.set('three');
    fixture.detectChanges();

    expect(tabs().map(t => t.getAttribute('tabindex'))).toEqual(['0', '-1', '-1', '-1']);
    expect(selected()).toBe('Three');
    expect(fixture.componentInstance.active()).toBe('three');
  });

  it('carries the public BEM classes', () => {
    // These are public API — consumers style against them.
    expect(root().querySelector('.wr-tabs')).toBeTruthy();
    expect(strip().classList.contains('wr-tabs__strip')).toBe(true);
    expect(tabs()[0].classList.contains('wr-tabs__tab')).toBe(true);
    expect(tabs()[0].classList.contains('wr-tabs__tab--active')).toBe(true);
  });
});

/**
 * The ARIA ids. A tab key is documented as parent-scoped ("used by the parent to
 * track the active tab"), so the DOCUMENT-wide uniqueness the ids need has to
 * come from the parent — otherwise two groups that both name a tab `overview`
 * emit the same id twice and the second group's `aria-labelledby` resolves into
 * the first.
 */
@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs>
      <wr-tab title="Overview" key="overview">Product overview</wr-tab>
      <wr-tab title="Details" key="details">Product details</wr-tab>
    </wr-tabs>
    <wr-tabs>
      <wr-tab title="Overview" key="overview">Settings overview</wr-tab>
      <wr-tab title="Advanced" key="my advanced">Settings advanced</wr-tab>
    </wr-tabs>
  `,
})
class TwoGroupsHost {}

describe('WrTabs ARIA ids across two groups on one page', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<TwoGroupsHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const groups = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('wr-tabs')];

  beforeEach(() => {
    fixture = TestBed.createComponent(TwoGroupsHost);
    fixture.detectChanges();
  });

  it('gives every id-bearing element a document-unique id', () => {
    const ids = [...root().querySelectorAll<HTMLElement>('[id]')].map(el => el.id);
    expect(ids).toHaveLength(6);
    expect(new Set(ids).size).toBe(6);
  });

  it('resolves each panel’s aria-labelledby to a tab in its OWN group', () => {
    for (const group of groups()) {
      const panel = group.querySelector<HTMLElement>('[role="tabpanel"]')!;
      const labelledBy = panel.getAttribute('aria-labelledby')!;
      const label = root().querySelector<HTMLElement>(`#${CSS.escape(labelledBy)}`);

      expect(label).toBeTruthy();
      expect(group.contains(label)).toBe(true);
    }
  });

  it('resolves each tab’s aria-controls to a panel in its OWN group', () => {
    for (const group of groups()) {
      const tab = group.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')!;
      const controls = tab.getAttribute('aria-controls')!;
      const panel = root().querySelector<HTMLElement>(`#${CSS.escape(controls)}`);

      expect(panel).toBeTruthy();
      expect(group.contains(panel)).toBe(true);
    }
  });

  it('keeps a key with a space to a single IDREF token', () => {
    // `aria-controls` is a SPACE-SEPARATED id list, so `key="my advanced"` used
    // to parse as two tokens, neither of which named anything.
    const ids = [...root().querySelectorAll<HTMLElement>('[id]')].map(el => el.id);
    for (const id of ids) expect(id).not.toContain(' ');
  });

  it('still moves focus with the arrow keys in the second group', () => {
    // The strip looks its neighbour up by `#id`, so the id shape and the
    // keyboard path have to stay in agreement.
    const second = groups()[1];
    const strip = second.querySelector<HTMLElement>('[role="tablist"]')!;
    strip.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    const tabs = [...second.querySelectorAll<HTMLElement>('[role="tab"]')];
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(document.activeElement).toBe(tabs[1]);
  });
});

/**
 * Reading direction. `Directionality` resolves the document's direction when it is
 * constructed, so the honest way to test the other one is to provide a fake —
 * writing `document.dir` mid-file would leak into whatever runs after it.
 *
 * Every case here is a PAIR. On its own, an RTL assertion cannot tell "mirrors
 * correctly" from "always goes left", so each direction states the outcome the
 * other one contradicts — except Home / End, which name a position in the list
 * rather than an edge of it and so must agree.
 */
describe('WrTabs under a reading direction', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-tabs')!;
  const strip = (): HTMLElement => root().querySelector<HTMLElement>('[role="tablist"]')!;
  const selected = (): string | undefined =>
    [...root().querySelectorAll<HTMLElement>('[role="tab"]')]
      .find(t => t.getAttribute('aria-selected') === 'true')
      ?.textContent?.trim();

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

  const key = (name: string): void => {
    strip().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  /** The strip's scroll metrics — jsdom lays nothing out, so they are declared. */
  const scrolledBy = (scrollLeft: number): void => {
    const el = strip();
    Object.defineProperty(el, 'scrollWidth', { value: 400, configurable: true });
    Object.defineProperty(el, 'clientWidth', { value: 200, configurable: true });
    Object.defineProperty(el, 'scrollLeft', { value: scrollLeft, configurable: true });
    el.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
  };

  const fades = (): { start: boolean; end: boolean } => ({
    start: host().classList.contains('wr-tabs--fade-start'),
    end: host().classList.contains('wr-tabs--fade-end'),
  });

  it('walks the arrows in visual order — ltr', () => {
    mount('ltr');

    // The enabled tabs are One, Two, Four; Three is disabled and skipped.
    key('ArrowRight');
    expect(selected()).toBe('Two');

    key('ArrowLeft');
    expect(selected()).toBe('One');
  });

  it('walks the arrows in visual order — rtl', () => {
    // The APG puts arrow keys on the VISUAL axis, and the strip is mirrored here:
    // ArrowRight moves toward the visual right, which is the PREVIOUS tab — so
    // from the first tab it wraps to the last rather than landing on 'Two'.
    mount('rtl');

    key('ArrowRight');
    expect(selected()).toBe('Four');

    key('ArrowLeft');
    expect(selected()).toBe('One');
  });

  it('leaves Home and End alone — they name a position, not an edge', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      mount(dir);

      key('End');
      expect(selected(), dir).toBe('Four');

      key('Home');
      expect(selected(), dir).toBe('One');
    }
  });

  it('fades the edge it has scrolled away from — ltr', () => {
    mount('ltr');

    scrolledBy(0);
    expect(fades()).toEqual({ start: false, end: true });

    // Scrolled to the far end: 400 of content in a 200 viewport.
    scrolledBy(200);
    expect(fades()).toEqual({ start: true, end: false });
  });

  it('fades the edge it has scrolled away from — rtl', () => {
    // Same two positions, opposite raw values: an RTL strip starts at its physical
    // right and `scrollLeft` counts DOWN from 0. Read literally that said "still at
    // the start, more to come" everywhere, so the end fade was pinned on and the
    // start fade never appeared.
    mount('rtl');

    scrolledBy(0);
    expect(fades()).toEqual({ start: false, end: true });

    scrolledBy(-200);
    expect(fades()).toEqual({ start: true, end: false });
  });

  it('treats an elastic overscroll past the start as the start, in both directions', () => {
    // A rubber-band past the inline start reports a `scrollLeft` of the sign the
    // OTHER direction uses, so reading the magnitude alone lights the start fade
    // while the strip is still sitting at its start — in LTR too, which is a
    // behaviour change for consumers who never set a direction at all.
    mount('ltr');
    scrolledBy(-20);
    expect(fades(), 'ltr').toEqual({ start: false, end: true });

    mount('rtl');
    scrolledBy(20);
    expect(fades(), 'rtl').toEqual({ start: false, end: true });
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs>
      @for (title of titles(); track $index) {
        <wr-tab [title]="title">{{ title }}</wr-tab>
      }
    </wr-tabs>
  `,
})
class DataTabsHost {
  readonly titles = signal(['One', 'Two']);
}

describe('WrTabs edge fades follow the tabs', () => {
  it('re-reads the overflow when tabs are added, removed or relabelled', async () => {
    const fixture = TestBed.createComponent(DataTabsHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const strip = root.querySelector<HTMLElement>('[role="tablist"]')!;
    let content = 200;
    Object.defineProperty(strip, 'scrollWidth', { get: () => content, configurable: true });
    Object.defineProperty(strip, 'clientWidth', { value: 200, configurable: true });
    const faded = (): boolean => root.querySelector('wr-tabs')!.classList.contains('wr-tabs--fade-end');
    const change = async (width: number, titles: string[]): Promise<void> => {
      content = width;
      fixture.componentInstance.titles.set(titles);
      fixture.detectChanges();
      await fixture.whenStable();
      fixture.detectChanges();
    };

    await change(400, ['One', 'Two', 'Three']);
    expect(faded()).toBe(true);
    await change(200, ['One', 'Two']);
    expect(faded()).toBe(false);
    await change(400, ['One', 'A much longer second title']);
    expect(faded()).toBe(true);
  });
});

/**
 * The arrows step from where FOCUS is, and in router mode that is the only
 * reading that can work: `activate()` is gated on `!isRouter()` there, so
 * `activeTab()` never moves and every ArrowRight recomputed the same
 * neighbour. Pressing it three times walked to the second tab and stopped.
 */
describe('WrTabs in router mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RouterHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const strip = (): HTMLElement => root().querySelector<HTMLElement>('[role="tablist"]')!;
  const headers = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tab"]')];
  const focused = (): string | undefined => (document.activeElement as HTMLElement | null)?.textContent?.trim();

  const press = (key: string): void => {
    strip().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
    fixture = TestBed.createComponent(RouterHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('walks the strip instead of bouncing off the same tab', () => {
    headers()[0].focus();

    press('ArrowRight');
    expect(focused()).toBe('Two');

    press('ArrowRight');
    expect(focused(), 'the cursor never left the second tab').toBe('Three');

    press('ArrowRight');
    expect(focused(), 'it should wrap to the first').toBe('One');
  });

  it('walks backwards too, and Home / End still name the ends', () => {
    headers()[2].focus();

    press('ArrowLeft');
    expect(focused()).toBe('Two');

    press('Home');
    expect(focused()).toBe('One');

    press('End');
    expect(focused()).toBe('Three');
  });
});

@Component({ template: 'Routed page' })
class Page {}

/** The same strip with real routes behind it, because the ROUTE is the selection here. */
@Component({
  imports: [RouterOutlet, WrTabs, WrTab, WrTabsRouting],
  template: `
    <wr-tabs wrTabsRouting>
      <wr-tab title="One" key="one" routerLink="/one" />
      <wr-tab title="Two" key="two" routerLink="/two" />
    </wr-tabs>
    <router-outlet />
  `,
})
class RoutedHost {}

describe('WrTabs selection in router mode', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RoutedHost>>;
  let router: Router;

  const headers = (): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]'),
  ];

  const navigate = async (url: string): Promise<void> => {
    await router.navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'one', component: Page },
          { path: 'two', component: Page },
        ]),
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(RoutedHost);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('announces the tab the route selected, not only the one it paints', async () => {
    await navigate('/two');

    // The `--active` class is paint and nothing else reads it; the strip used to
    // ship as a `role="tablist"` in which no tab was ever selected. Both readings
    // come off the one `routerActive()`, so they cannot drift apart.
    expect(headers()[1].classList.contains('wr-tabs__tab--active')).toBe(true);
    expect(headers()[1].getAttribute('aria-selected')).toBe('true');
    expect(headers()[0].getAttribute('aria-selected')).toBe('false');
  });

  it('moves the announced selection with the route', async () => {
    await navigate('/two');
    await navigate('/one');

    expect(headers()[0].getAttribute('aria-selected')).toBe('true');
    expect(headers()[1].getAttribute('aria-selected')).toBe('false');
  });

  it('keeps one tab stop, on the tab the route selects', async () => {
    // Every router tab used to carry `tabindex="0"`, so Tab walked the whole strip
    // before it left — the roving stop content mode keeps was missing here. With
    // no tab matching the URL the first one holds it, or the strip is unreachable.
    const stops = (): string[] =>
      headers()
        .filter(h => h.getAttribute('tabindex') === '0')
        .map(h => h.textContent.trim());

    expect(stops()).toEqual(['One']);

    await navigate('/two');
    expect(stops()).toEqual(['Two']);
  });

  it('activates the focused tab with Space, not only with Enter', async () => {
    // The anchor answers Enter as any link does; Space on a bare link scrolls the
    // page. `role="tab"` promises both keys.
    const space = new KeyboardEvent('keydown', { key: ' ', bubbles: true, cancelable: true });
    headers()[1].dispatchEvent(space);
    await fixture.whenStable();
    fixture.detectChanges();

    expect(space.defaultPrevented).toBe(true);
    expect(router.url).toBe('/two');
    expect(headers()[1].getAttribute('aria-selected')).toBe('true');
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [(active)]="active">
      @for (key of keys(); track key) {
        <wr-tab [key]="key" [title]="key">Content {{ key }}</wr-tab>
      }
    </wr-tabs>
  `,
})
class DynamicHost {
  readonly keys = signal(['a', 'b', 'c']);
  readonly active = signal<string | null>('c');
}

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [(active)]="active">
      <wr-tab title="One" key="one">Panel one</wr-tab>
      <wr-tab title="Two" key="two" [disabled]="twoDisabled()">Panel two</wr-tab>
      <wr-tab title="Three" key="three">Panel three</wr-tab>
    </wr-tabs>
  `,
})
class RuntimeDisabledHost {
  readonly active = signal<string | null>('two');
  readonly twoDisabled = signal(false);
}

describe('WrTabs when the active tab is disabled at runtime', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<RuntimeDisabledHost>>;

  const tabs = (): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]'),
  ];
  const stops = (): (string | undefined)[] =>
    tabs()
      .filter(t => t.getAttribute('tabindex') === '0')
      .map(t => t.textContent?.trim());
  const panel = (): string | undefined =>
    (fixture.nativeElement as HTMLElement).querySelector('[role="tabpanel"]')?.textContent?.trim();

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(RuntimeDisabledHost);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    fixture.destroy();
  });

  it('keeps one tab stop, on the first enabled tab, and leaves the panel alone', () => {
    expect(stops()).toEqual(['Two']);

    fixture.componentInstance.twoDisabled.set(true);
    fixture.detectChanges();

    expect(stops()).toEqual(['One']);
    expect(panel()).toBe('Panel two');
    expect(fixture.componentInstance.active()).toBe('two');
  });

  it('still walks the strip with the arrow keys from that stop', () => {
    fixture.componentInstance.twoDisabled.set(true);
    fixture.detectChanges();

    const stop = tabs()[0];
    stop.focus();
    stop.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(fixture.componentInstance.active()).toBe('three');
    expect(stops()).toEqual(['Three']);
    expect(document.activeElement).toBe(tabs()[2]);
  });

  it('gives the stop back to the active tab when it is enabled again', () => {
    fixture.componentInstance.twoDisabled.set(true);
    fixture.detectChanges();
    fixture.componentInstance.twoDisabled.set(false);
    fixture.detectChanges();

    expect(stops()).toEqual(['Two']);
  });
});

describe('WrTabs when the tab list changes under it', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<DynamicHost>>;

  const selected = (): string | undefined =>
    [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')]
      .find(t => t.getAttribute('aria-selected') === 'true')
      ?.textContent?.trim();

  beforeEach(async () => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(DynamicHost);
    fixture.detectChanges();
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('writes the tab it falls back to into the binding when the active one is removed', async () => {
    expect(selected()).toBe('c');

    fixture.componentInstance.keys.set(['a', 'b']);
    fixture.detectChanges();
    await fixture.whenStable();

    // The strip fell back to `a` and the binding kept `c`: a host saving the
    // selection saved a key that no tab had.
    expect(selected()).toBe('a');
    expect(fixture.componentInstance.active()).toBe('a');

    // And a tab added later under the old key does not take the selection back.
    fixture.componentInstance.keys.set(['a', 'b', 'c']);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(selected()).toBe('a');
  });

  it('seeds a key bound in a loop, not the generated default it starts on', async () => {
    // The first passes see each `[key]` still on its `wrRandomId()` default, so the
    // seed used to write `wr-tab-…` into the binding and never look again.
    fixture.destroy();
    fixture = TestBed.createComponent(DynamicHost);
    fixture.componentInstance.active.set(null);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(fixture.componentInstance.active()).toBe('a');
    expect(selected()).toBe('a');
  });
});

/**
 * `ngwr/tabs` names no `@angular/router` symbol, so a strip that carries a
 * `routerLink` and nothing to serve it has to say so. The alternative — falling
 * back to the content branch — renders buttons that navigate nowhere over an
 * empty panel, which looks like a working strip and names nothing.
 *
 * The host below is the likelier half of the mistake: the attribute is on the
 * element and the symbol is missing from `imports`, so nothing matches it and
 * `wrTabsRouting` is an inert DOM attribute.
 */
@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs wrTabsRouting>
      <wr-tab title="One" key="one" routerLink="/one" />
    </wr-tabs>
  `,
})
class UnroutedHost {}

describe('WrTabs in router mode with no routing adapter', () => {
  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  it('names the import it is missing rather than degrading', () => {
    const fixture = TestBed.createComponent(UnroutedHost);

    // `provideRouter` is present above and deliberately does not help: what is
    // missing is the directive in `imports`, and the message has to say which.
    expect(() => fixture.detectChanges()).toThrowError(/ngwr\/tabs\/router/);
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs>
      <wr-tab title="Inbox" key="inbox" [count]="unread()">Mail</wr-tab>
      <wr-tab title="Sent" key="sent">Out</wr-tab>
    </wr-tabs>
  `,
})
class CountHost {
  readonly unread = signal<number | null>(3);
}

describe('WrTab count', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<CountHost>>;

  const header = (i: number): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tab"]')[i];

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(CountHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders a badge after the label and folds it into the name', () => {
    const inbox = header(0);
    expect(inbox.querySelector('.wr-tabs__tab-label')?.textContent?.trim()).toBe('Inbox');
    expect(inbox.querySelector('.wr-tabs__count')?.textContent?.trim()).toBe('3');
    expect(inbox.getAttribute('aria-label')).toBe('Inbox, 3');
  });

  it('draws nothing, and keeps the visible text as the name, without a count', () => {
    const sent = header(1);
    expect(sent.querySelector('.wr-tabs__count')).toBeNull();
    expect(sent.hasAttribute('aria-label')).toBe(false);
  });

  it('follows the bound value, shows zero, and hides on null', () => {
    fixture.componentInstance.unread.set(0);
    fixture.detectChanges();
    expect(header(0).querySelector('.wr-tabs__count')?.textContent?.trim()).toBe('0');
    expect(header(0).getAttribute('aria-label')).toBe('Inbox, 0');

    fixture.componentInstance.unread.set(null);
    fixture.detectChanges();
    expect(header(0).querySelector('.wr-tabs__count')).toBeNull();
    expect(header(0).hasAttribute('aria-label')).toBe(false);
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [keepMounted]="keep()">
      <wr-tab title="One" key="one"><input class="draft" /></wr-tab>
      <wr-tab title="Two" key="two">Panel two</wr-tab>
      <wr-tab title="Three" key="three">Panel three</wr-tab>
    </wr-tabs>
  `,
})
class KeepHost {
  readonly keep = signal(true);
}

describe('WrTabs keepMounted', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<KeepHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const tabs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tab"]')];
  const panels = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  const select = (i: number): void => {
    tabs()[i].click();
    fixture.detectChanges();
  };

  beforeEach(() => {
    fixture = TestBed.createComponent(KeepHost);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders a panel on its first visit only', () => {
    expect(panels()).toHaveLength(1);
    select(1);
    expect(panels()).toHaveLength(2);
    expect(root().textContent).not.toContain('Panel three');
  });

  it('keeps the state of a panel across a switch', () => {
    const input = root().querySelector<HTMLInputElement>('.draft')!;
    input.value = 'typed';
    select(1);
    select(0);
    expect(root().querySelector<HTMLInputElement>('.draft')).toBe(input);
    expect(input.value).toBe('typed');
  });

  it('hides the inactive panels', () => {
    select(1);
    expect(panels().map(p => p.hidden)).toEqual([true, false]);
  });

  it('keeps role, id and the labelling on every panel, and aria-controls on a panel that exists', () => {
    select(1);
    panels().forEach((p, i) => {
      expect(tabs()[i].getAttribute('aria-controls')).toBe(p.id);
      expect(p.getAttribute('aria-labelledby')).toBe(tabs()[i].id);
    });
    expect(tabs()[2].hasAttribute('aria-controls')).toBe(false);
  });

  it('destroys the other panels when off, as before', () => {
    fixture.componentInstance.keep.set(false);
    fixture.detectChanges();
    select(1);
    expect(panels()).toHaveLength(1);
    expect(panels()[0].hidden).toBe(false);
    expect(tabs()[2].getAttribute('aria-controls')).toBeTruthy();
  });
});

const ICON = '<svg viewBox="0 0 24 24"><path d="M1 1" /></svg>';

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs>
      <wr-tab title="Home" key="home" [icon]="icon()">Home</wr-tab>
      <wr-tab title="Plain" key="plain">Plain</wr-tab>
    </wr-tabs>
  `,
})
class IconHost {
  readonly icon = signal<string | null>('folder');
}

@Component({
  imports: [WrTabs, WrTab, WrTabsRouting],
  template: `
    <wr-tabs wrTabsRouting>
      <wr-tab title="One" routerLink="/one" icon="folder" />
      <wr-tab title="Two" routerLink="/two" />
    </wr-tabs>
  `,
})
class IconRouterHost {}

describe('WrTab icon', () => {
  const tabsOf = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[role="tab"]')];

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideWrIcons([wrSvgIcon('folder', ICON)])],
    });
  });

  it('draws the icon before the label, hidden from the name, and nothing without one', () => {
    const fixture = TestBed.createComponent(IconHost);
    fixture.detectChanges();
    const [home, plain] = tabsOf(fixture.nativeElement as HTMLElement);

    const icon = home.querySelector<HTMLElement>('wr-icon.wr-tabs__icon')!;
    expect(icon.getAttribute('data-icon')).toBe('folder');
    expect(icon.nextElementSibling?.classList.contains('wr-tabs__tab-label')).toBe(true);
    expect(icon.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(home.textContent?.trim()).toBe('Home');
    expect(plain.querySelector('.wr-tabs__icon')).toBeNull();

    fixture.componentInstance.icon.set(null);
    fixture.detectChanges();
    expect(home.querySelector('.wr-tabs__icon')).toBeNull();
    fixture.destroy();
  });

  it('draws it on a router tab too', () => {
    const fixture = TestBed.createComponent(IconRouterHost);
    fixture.detectChanges();
    const [one, two] = tabsOf(fixture.nativeElement as HTMLElement);

    expect(one.tagName).toBe('A');
    expect(one.querySelector('wr-icon.wr-tabs__icon')?.getAttribute('data-icon')).toBe('folder');
    expect(two.querySelector('.wr-tabs__icon')).toBeNull();
    fixture.destroy();
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs [orientation]="orientation()" [keepMounted]="keep()">
      <wr-tab title="One" key="one">Panel one</wr-tab>
      <wr-tab title="Two" key="two" [count]="3">Panel two</wr-tab>
      <wr-tab title="Three" key="three" [disabled]="true">Panel three</wr-tab>
      <wr-tab title="Four" key="four">Panel four</wr-tab>
    </wr-tabs>
  `,
})
class OrientationHost {
  readonly orientation = signal<'horizontal' | 'vertical'>('vertical');
  readonly keep = signal(false);
}

describe('WrTabs orientation', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<OrientationHost>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-tabs')!;
  const strip = (): HTMLElement => root().querySelector<HTMLElement>('[role="tablist"]')!;
  const tabs = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tab"]')];
  const panels = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('[role="tabpanel"]')];
  const selected = (): string | null | undefined =>
    tabs()
      .find(t => t.getAttribute('aria-selected') === 'true')
      ?.querySelector('.wr-tabs__tab-label')?.textContent;
  const key = (name: string): KeyboardEvent => {
    const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
    strip().dispatchEvent(event);
    fixture.detectChanges();
    return event;
  };
  const mount = (dir: Direction = 'ltr'): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: Directionality, useValue: { value: dir, valueSignal: signal(dir), change: new Subject() } },
      ],
    });
    fixture = TestBed.createComponent(OrientationHost);
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  it('announces the axis and paints the modifier', () => {
    mount();
    expect(strip().getAttribute('aria-orientation')).toBe('vertical');
    expect(host().classList.contains('wr-tabs--vertical')).toBe(true);

    fixture.componentInstance.orientation.set('horizontal');
    fixture.detectChanges();
    expect(strip().getAttribute('aria-orientation')).toBe('horizontal');
    expect(host().classList.contains('wr-tabs--vertical')).toBe(false);
  });

  it('walks a vertical strip with Up and Down, moving focus and skipping a disabled tab', () => {
    mount();

    expect(key('ArrowDown').defaultPrevented).toBe(true);
    expect(selected()).toBe('Two');
    expect(root().ownerDocument.activeElement).toBe(tabs()[1]);

    key('ArrowDown');
    expect(selected()).toBe('Four');
    key('ArrowDown');
    expect(selected()).toBe('One');
    key('ArrowUp');
    expect(selected()).toBe('Four');

    key('Home');
    expect(selected()).toBe('One');
    key('End');
    expect(selected()).toBe('Four');
  });

  it('leaves Left and Right to the page when vertical, in both directions', () => {
    for (const dir of ['ltr', 'rtl'] as const) {
      mount(dir);
      expect(key('ArrowRight').defaultPrevented, dir).toBe(false);
      expect(key('ArrowLeft').defaultPrevented, dir).toBe(false);
      expect(selected(), dir).toBe('One');
      // Down is the next tab whatever the reading direction.
      key('ArrowDown');
      expect(selected(), dir).toBe('Two');
      fixture.destroy();
    }
    mount();
  });

  it('leaves Up and Down to the page when horizontal', () => {
    mount();
    fixture.componentInstance.orientation.set('horizontal');
    fixture.detectChanges();

    expect(key('ArrowDown').defaultPrevented).toBe(false);
    expect(key('ArrowUp').defaultPrevented).toBe(false);
    expect(selected()).toBe('One');
    key('ArrowRight');
    expect(selected()).toBe('Two');
  });

  it('keeps the count and the visited panels when vertical', () => {
    mount();
    fixture.componentInstance.keep.set(true);
    fixture.detectChanges();

    expect(tabs()[1].querySelector('.wr-tabs__count')?.textContent).toBe('3');
    key('ArrowDown');
    expect(panels().map(p => p.hidden)).toEqual([true, false]);
    expect(tabs()[1].getAttribute('aria-controls')).toBe(panels()[1].id);
  });

  it('measures the fades on the block axis when vertical', () => {
    mount();
    const el = strip();
    Object.defineProperties(el, {
      scrollHeight: { configurable: true, value: 400 },
      clientHeight: { configurable: true, value: 200 },
      scrollTop: { configurable: true, writable: true, value: 0 },
    });
    const fades = (): { start: boolean; end: boolean } => ({
      start: host().classList.contains('wr-tabs--fade-start'),
      end: host().classList.contains('wr-tabs--fade-end'),
    });

    el.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fades()).toEqual({ start: false, end: true });

    el.scrollTop = 200;
    el.dispatchEvent(new Event('scroll'));
    fixture.detectChanges();
    expect(fades()).toEqual({ start: true, end: false });
  });
});

@Component({
  imports: [WrTabs, WrTab],
  template: `
    <wr-tabs>
      <wr-tab title="One" key="one" />
      <wr-tab title="Two" key="two" />
    </wr-tabs>
    <wr-tabs [keepMounted]="true">
      <wr-tab title="Three" key="three" />
    </wr-tabs>
    <wr-tabs>
      <wr-tab title="Four" key="four">Body</wr-tab>
    </wr-tabs>
  `,
})
class EmptyPanelHost {}

describe('WrTabs with no tab content', () => {
  it('hides a panel that renders nothing and keeps one that does', () => {
    const style = document.createElement('style');
    style.textContent = compileSass(`@use 'tabs/styles';`);
    document.head.append(style);
    try {
      const fixture = TestBed.createComponent(EmptyPanelHost);
      fixture.detectChanges();
      const panels = [...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('[role="tabpanel"]')];
      expect(panels.map(p => getComputedStyle(p).display === 'none')).toEqual([true, true, false]);
    } finally {
      style.remove();
    }
  });
});

describe('WrTabs inside a panel of vertical tabs', () => {
  @Component({
    imports: [WrTabs, WrTab],
    template: `
      <wr-tabs orientation="vertical">
        <wr-tab key="account" title="Account">
          <wr-tabs>
            <wr-tab key="profile" title="Profile">Name</wr-tab>
          </wr-tabs>
        </wr-tab>
      </wr-tabs>
    `,
  })
  class NestedHost {}

  it('stay horizontal', async () => {
    const css = compileSass(`@use 'tabs/styles';`);
    const fixture = TestBed.createComponent(NestedHost);
    await fixture.whenStable();
    const outer = (fixture.nativeElement as HTMLElement).querySelector('wr-tabs')!;
    const inner = outer.querySelector('wr-tabs')!;
    // As the fades of a strip that overflows would mark the outer host.
    outer.classList.add('wr-tabs--fade-start', 'wr-tabs--fade-end');
    const styles = (host: Element, part: string): Map<string, string> =>
      matchedDeclarations(css, host.querySelector(part)!);

    expect(styles(outer, '.wr-tabs__strip').get('flex-direction')).toBe('column');
    expect(styles(outer, '.wr-tabs__tab').has('border-inline-end')).toBe(true);
    expect(styles(inner, '.wr-tabs__strip').has('flex-direction')).toBe(false);
    expect(styles(inner, '.wr-tabs__strip').get('--wr-tabs-fade-start')).toBe('0px');
    expect(styles(inner, '.wr-tabs__tab').has('border-inline-end')).toBe(false);
    expect(styles(inner, '.wr-tabs__panel').has('padding-inline-start')).toBe(false);
    fixture.destroy();
  });
});
