import { Component, PLATFORM_ID, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { WrScroll } from 'ngwr/scroll';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

import { WrAnchor } from './anchor';
import type { WrAnchorLink } from './types';

const LINKS: readonly WrAnchorLink[] = [
  { id: 'intro', label: 'Introduction' },
  {
    id: 'usage',
    label: 'Usage',
    children: [
      { id: 'basic', label: 'Basic' },
      { id: 'advanced', label: 'Advanced' },
    ],
  },
];

/**
 * The targets sit AFTER the anchor in the template, which is how a page is
 * actually laid out — and is what broke the first scroll-spy pass.
 */
@Component({
  imports: [WrAnchor],
  template: `
    <wr-anchor
      [links]="links()"
      [offset]="offset()"
      [hitArea]="hitArea()"
      [ariaLabel]="ariaLabel()"
      [container]="container()"
    />
    <div class="box">
      <h2 id="intro">Introduction</h2>
      <h2 id="usage">Usage</h2>
      <h3 id="basic">Basic</h3>
      <h3 id="advanced">Advanced</h3>
      <h4 id="deeper">Deeper</h4>
    </div>
  `,
})
class Host {
  readonly links = signal<readonly WrAnchorLink[]>(LINKS);
  readonly offset = signal(0);
  readonly hitArea = signal(80);
  readonly ariaLabel = signal<string | null>(null);
  readonly container = signal<HTMLElement | null>(null);
}

/**
 * jsdom has no layout at all: every `getBoundingClientRect()` is zeroes, so the
 * spy's geometry has to be handed to it explicitly. Each target's rect is stubbed
 * per test — which is honest about what is being tested (the comparison against
 * the cursor line, not the browser's measuring).
 */
describe('WrAnchor', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let scroll: { to: ReturnType<typeof vi.fn>; toTop: ReturnType<typeof vi.fn> };

  const path = (): string => location.pathname + location.search;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-anchor')!;
  const links = (): HTMLAnchorElement[] => [...root().querySelectorAll<HTMLAnchorElement>('.wr-anchor__link')];
  const linkFor = (id: string): HTMLAnchorElement => links().find(a => a.getAttribute('href')!.endsWith(`#${id}`))!;
  const activeIds = (): string[] =>
    links()
      .filter(a => a.classList.contains('wr-anchor__link--active'))
      .map(a => a.getAttribute('href')!.split('#')[1]);

  /** The spy measures once per frame, so the frames are run by hand. */
  let frames: FrameRequestCallback[] = [];
  const runFrame = (): void => {
    const due = frames;
    frames = [];
    for (const callback of due) callback(0);
    fixture.detectChanges();
  };

  const setTops = (tops: Record<string, number>): void => {
    for (const [id, top] of Object.entries(tops)) {
      const el = document.getElementById(id)!;
      el.getBoundingClientRect = (): DOMRect => ({ top, bottom: top + 20, height: 20 }) as DOMRect;
    }
  };

  /** Give each id a top edge, then let the spy read them. */
  const placeTargets = (tops: Record<string, number>): void => {
    setTops(tops);
    window.dispatchEvent(new Event('scroll'));
    runFrame();
  };

  const mount = async (providers: unknown[] = []): Promise<void> => {
    scroll = { to: vi.fn(), toTop: vi.fn() };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: WrScroll, useValue: scroll }, ...(providers as never[])],
    });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };

  beforeEach(async () => {
    frames = [];
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => frames.push(callback));
    vi.stubGlobal('cancelAnimationFrame', (): void => {
      frames = [];
    });
    await mount();
  });

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  it('is a named navigation landmark', () => {
    expect(host().getAttribute('role')).toBe('navigation');
    expect(host().getAttribute('aria-label')).toBe('Table of contents');
  });

  it('takes its name from the consumer', () => {
    // It used to be a static English attribute on the host, which no consumer
    // could override and no catalog could translate.
    fixture.componentInstance.ariaLabel.set('On this page');
    fixture.detectChanges();

    expect(host().getAttribute('aria-label')).toBe('On this page');
  });

  it('renders a link per entry, with children in a nested list', () => {
    expect(links().map(a => a.textContent.trim())).toEqual(['Introduction', 'Usage', 'Basic', 'Advanced']);
    expect(linkFor('basic').closest('.wr-anchor__list--nested')).not.toBeNull();
    expect(linkFor('usage').closest('.wr-anchor__list--nested')).toBeNull();
  });

  it('links to the ids as fragments, so it still works with scripting off', () => {
    const p = path();
    expect(links().map(a => a.getAttribute('href'))).toEqual([
      `${p}#intro`,
      `${p}#usage`,
      `${p}#basic`,
      `${p}#advanced`,
    ]);
  });

  it('keeps the current path and query in the href, whatever the base is', () => {
    history.replaceState(null, '', '/docs/page?tab=2');
    fixture.componentInstance.links.set([...LINKS]);
    fixture.detectChanges();

    expect(linkFor('intro').getAttribute('href')).toBe('/docs/page?tab=2#intro');
    history.replaceState(null, '', '/');
  });

  it('leaves modified and non-primary clicks to the browser', () => {
    for (const init of [{ ctrlKey: true }, { metaKey: true }, { shiftKey: true }, { button: 1 }]) {
      const event = new MouseEvent('click', { bubbles: true, cancelable: true, ...init });
      linkFor('intro').dispatchEvent(event);
      expect(event.defaultPrevented).toBe(false);
    }
    const plain = new MouseEvent('click', { bubbles: true, cancelable: true });
    linkFor('intro').dispatchEvent(plain);
    expect(plain.defaultPrevented).toBe(true);
  });

  it('highlights something on first paint, without waiting for a scroll', () => {
    // The first pass used to run in the constructor, before the targets existed:
    // `getElementById` found nothing and the page sat with no highlight until the
    // reader scrolled. Every rect is zeroes here, so the cursor line is below all
    // four targets and the LAST one legitimately wins.
    expect(activeIds()).toEqual(['advanced']);
  });

  it('highlights the last heading that has passed the cursor line', () => {
    placeTargets({ intro: -40, usage: 200, basic: 400, advanced: 600 });

    expect(activeIds()).toEqual(['intro']);
    expect(linkFor('intro').getAttribute('aria-current')).toBe('location');
    expect(linkFor('usage').getAttribute('aria-current')).toBeNull();
  });

  it('moves the highlight down as headings pass', () => {
    placeTargets({ intro: -400, usage: -100, basic: -20, advanced: 300 });

    expect(activeIds()).toEqual(['basic']);
  });

  it('counts a heading as passed while it is still within the hit area', () => {
    // Cursor = offset + hitArea, so a heading 60px below the top is already
    // active at the default 80px hit area.
    placeTargets({ intro: 60, usage: 500, basic: 600, advanced: 700 });
    expect(activeIds()).toEqual(['intro']);

    fixture.componentInstance.hitArea.set(20);
    fixture.detectChanges();
    placeTargets({ intro: 60, usage: 500, basic: 600, advanced: 700 });
    expect(activeIds()).toEqual([]);
  });

  it('adds the sticky-header offset to the cursor line', () => {
    fixture.componentInstance.offset.set(200);
    fixture.componentInstance.hitArea.set(0);
    fixture.detectChanges();
    placeTargets({ intro: 100, usage: 150, basic: 900, advanced: 950 });

    expect(activeIds()).toEqual(['usage']);
  });

  it('stops at the first heading below the line, taking the list as document order', () => {
    // Deliberate: a table of contents is in document order, and stopping is what
    // keeps a later-but-higher target from stealing the highlight.
    placeTargets({ intro: -100, usage: 500, basic: -50, advanced: -40 });

    expect(activeIds()).toEqual(['intro']);
  });

  it('highlights nothing when every heading is still below the line', () => {
    placeTargets({ intro: 500, usage: 600, basic: 700, advanced: 800 });

    expect(activeIds()).toEqual([]);
    expect(links().every(a => a.getAttribute('aria-current') === null)).toBe(true);
  });

  it('ignores an id that is not on the page', () => {
    fixture.componentInstance.links.set([{ id: 'nowhere', label: 'Nowhere' }, ...LINKS]);
    fixture.detectChanges();
    placeTargets({ intro: -10, usage: 500, basic: 600, advanced: 700 });

    expect(activeIds()).toEqual(['intro']);
  });

  it('re-measures at rest when the links, offset or hit area change', () => {
    setTops({ intro: -400, usage: 60, basic: 500, advanced: 600 });
    fixture.componentInstance.hitArea.set(81);
    fixture.detectChanges();
    expect(activeIds()).toEqual(['usage']);

    fixture.componentInstance.hitArea.set(20);
    fixture.detectChanges();
    expect(activeIds()).toEqual(['intro']);

    fixture.componentInstance.links.set([{ id: 'basic', label: 'Basic' }]);
    setTops({ basic: -10 });
    fixture.detectChanges();
    expect(activeIds()).toEqual(['basic']);
  });

  it('scrolls to a clicked target instead of letting the browser jump', () => {
    const event = new MouseEvent('click', { bubbles: true, cancelable: true });
    fixture.componentInstance.offset.set(80);
    fixture.detectChanges();
    linkFor('basic').dispatchEvent(event);
    fixture.detectChanges();

    expect(event.defaultPrevented).toBe(true);
    expect(scroll.to).toHaveBeenCalledWith('#basic', { offset: 80 });
    // Highlighted immediately, rather than after the smooth scroll settles.
    expect(activeIds()).toEqual(['basic']);
  });

  it('keeps a clicked entry lit where the page runs out of scroll short of its target', () => {
    // jsdom has no scrollable height, so a click here always lands at the end of
    // the page — exactly where it broke: the last target stops below the cursor
    // line, and the spy handed the highlight straight back to the entry above it.
    const scrollTo = (y: number): void => {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
    };
    try {
      placeTargets({ intro: -400, usage: -200, basic: 20, advanced: 300 });
      expect(activeIds()).toEqual(['basic']);

      linkFor('advanced').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      // The scroll that ends the trip, with the target still below the line.
      placeTargets({ intro: -400, usage: -200, basic: 20, advanced: 300 });
      expect(activeIds()).toEqual(['advanced']);

      // Scrolling away from where the click went is the reader's own doing, and
      // the spy takes over again.
      scrollTo(240);
      placeTargets({ intro: -160, usage: 40, basic: 260, advanced: 540 });
      expect(activeIds()).toEqual(['usage']);
    } finally {
      scrollTo(0);
    }
  });

  it('drops a pin whose link is gone, so the spy lights a link that remains', () => {
    const scrollTo = (y: number): void => {
      Object.defineProperty(window, 'scrollY', { value: y, configurable: true, writable: true });
    };
    try {
      placeTargets({ intro: -400, usage: -200, basic: 20, advanced: 300 });
      linkFor('advanced').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      placeTargets({ intro: -400, usage: -200, basic: 20, advanced: 300 });
      expect(activeIds()).toEqual(['advanced']);

      fixture.componentInstance.links.set([{ id: 'basic', label: 'Basic' }]);
      setTops({ basic: -10 });
      fixture.detectChanges();
      expect(activeIds()).toEqual(['basic']);
    } finally {
      scrollTo(0);
    }
  });

  describe('with a scroll container', () => {
    const BOX_TOP = 300;
    let boxTop = 0;

    const box = (): HTMLElement => root().querySelector<HTMLElement>('.box')!;

    /** The box as jsdom cannot lay it out: where it sits, and how far it is scrolled. */
    const modelBox = (): void => {
      boxTop = 0;
      box().getBoundingClientRect = (): DOMRect => ({ top: BOX_TOP, bottom: BOX_TOP + 200, height: 200 }) as DOMRect;
      Object.defineProperty(box(), 'scrollTop', { configurable: true, get: () => boxTop });
    };

    const scrollBox = (y: number, tops: Record<string, number>): void => {
      boxTop = y;
      setTops(tops);
      box().dispatchEvent(new Event('scroll'));
      runFrame();
    };

    const follow = (container: HTMLElement | null): void => {
      fixture.componentInstance.container.set(container);
      fixture.detectChanges();
    };

    it('activates the link whose target passed the top of the container', () => {
      modelBox();
      follow(box());
      // Against the viewport every target is far below the line.
      scrollBox(120, { intro: BOX_TOP - 40, usage: BOX_TOP + 200, basic: BOX_TOP + 400, advanced: BOX_TOP + 600 });
      expect(activeIds()).toEqual(['intro']);

      scrollBox(400, { intro: BOX_TOP - 400, usage: BOX_TOP - 100, basic: BOX_TOP + 60, advanced: BOX_TOP + 300 });
      expect(activeIds()).toEqual(['basic']);
    });

    it('re-measures at rest when it gets a container, and stops listening to the window', () => {
      modelBox();
      setTops({ intro: BOX_TOP - 40, usage: BOX_TOP + 200, basic: BOX_TOP + 400, advanced: BOX_TOP + 600 });
      window.dispatchEvent(new Event('scroll'));
      runFrame();
      expect(activeIds()).toEqual([]);

      follow(box());
      expect(activeIds()).toEqual(['intro']);

      window.dispatchEvent(new Event('scroll'));
      expect(frames).toEqual([]);
    });

    it('adds the offset and the hit area to the top of the container', () => {
      modelBox();
      fixture.componentInstance.offset.set(50);
      fixture.componentInstance.hitArea.set(10);
      follow(box());
      scrollBox(10, { intro: BOX_TOP + 60, usage: BOX_TOP + 61, basic: BOX_TOP + 400, advanced: BOX_TOP + 600 });

      expect(activeIds()).toEqual(['intro']);
    });

    it('scrolls the container on a click, and leaves the window alone', async () => {
      await mount([{ provide: WrScroll, useClass: WrScroll }]);
      modelBox();
      const moved = vi.fn();
      box().scrollTo = moved;
      const page = vi.spyOn(window, 'scrollTo').mockImplementation(() => undefined);
      fixture.componentInstance.offset.set(20);
      follow(box());
      scrollBox(100, { intro: BOX_TOP - 100, usage: BOX_TOP + 40, basic: BOX_TOP + 300, advanced: BOX_TOP + 500 });
      expect(activeIds()).toEqual(['usage']);

      linkFor('advanced').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();

      // 500 below the top of the box, which is already scrolled by 100, less the offset.
      expect(moved).toHaveBeenCalledWith(expect.objectContaining({ top: 580 }));
      expect(page).not.toHaveBeenCalled();
      expect(window.scrollY).toBe(0);
      expect(activeIds()).toEqual(['advanced']);
    });

    it('keeps a clicked entry lit where the container runs out of scroll', () => {
      // No scrollable height here either, so the click lands where the box already is.
      modelBox();
      follow(box());
      const tops = { intro: BOX_TOP - 400, usage: BOX_TOP - 200, basic: BOX_TOP + 20, advanced: BOX_TOP + 300 };
      scrollBox(0, tops);
      expect(activeIds()).toEqual(['basic']);

      linkFor('advanced').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      fixture.detectChanges();
      expect(scroll.to).toHaveBeenCalledWith('#advanced', { offset: 0, container: box() });
      scrollBox(0, tops);
      expect(activeIds()).toEqual(['advanced']);

      // The reader scrolls the box away, and the spy takes over again.
      scrollBox(240, { intro: BOX_TOP - 160, usage: BOX_TOP + 40, basic: BOX_TOP + 260, advanced: BOX_TOP + 540 });
      expect(activeIds()).toEqual(['usage']);
    });

    it('goes back to the window when the container is cleared', () => {
      modelBox();
      follow(box());
      scrollBox(120, { intro: BOX_TOP - 40, usage: BOX_TOP + 200, basic: BOX_TOP + 400, advanced: BOX_TOP + 600 });
      expect(activeIds()).toEqual(['intro']);

      // Measured against the viewport again, at rest.
      follow(null);
      expect(activeIds()).toEqual([]);

      box().dispatchEvent(new Event('scroll'));
      expect(frames).toEqual([]);

      placeTargets({ intro: -400, usage: -100, basic: -20, advanced: 300 });
      expect(activeIds()).toEqual(['basic']);

      linkFor('usage').dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
      expect(scroll.to).toHaveBeenLastCalledWith('#usage', { offset: 0 });
    });

    it('drops the listener on the container when it goes away', () => {
      follow(box());
      const remove = vi.spyOn(box(), 'removeEventListener');
      fixture.destroy();

      expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
    });
  });

  it('measures the headings once per frame, however many scroll events the frame held', () => {
    setTops({ intro: -400, usage: -100, basic: -20, advanced: 300 });
    const lookups = vi.spyOn(document, 'getElementById');

    for (let i = 0; i < 20; i++) window.dispatchEvent(new Event('scroll'));
    expect(lookups).not.toHaveBeenCalled();

    runFrame();
    // One pass: the three headings above the line and the one that ends it.
    expect(lookups.mock.calls.map(([id]) => id)).toEqual(['intro', 'usage', 'basic', 'advanced']);
    expect(activeIds()).toEqual(['basic']);

    // The next frame measures again.
    setTops({ intro: -40, usage: 200, basic: 400, advanced: 600 });
    window.dispatchEvent(new Event('scroll'));
    runFrame();
    expect(activeIds()).toEqual(['intro']);
  });

  it('drops a measurement still waiting for its frame when it goes away', () => {
    const lookups = vi.spyOn(document, 'getElementById');
    window.dispatchEvent(new Event('scroll'));
    fixture.destroy();

    expect(frames).toEqual([]);
    expect(lookups).not.toHaveBeenCalled();
  });

  it('drops its listener when it goes away', () => {
    const remove = vi.spyOn(window, 'removeEventListener');
    fixture.destroy();

    expect(remove).toHaveBeenCalledWith('scroll', expect.any(Function));
  });

  it('renders the list without touching the page on the server', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    await mount([{ provide: PLATFORM_ID, useValue: 'server' }]);

    expect(links().length).toBe(4);
    expect(add).not.toHaveBeenCalledWith('scroll', expect.anything(), expect.anything());
    expect(activeIds()).toEqual([]);
  });

  it('never makes a grandchild active, because no link renders one', () => {
    // `WrAnchorLink` documents one level of nesting and the template renders
    // exactly that. The spy used to walk the tree all the way down, so a third
    // level became `activeId` while no rendered link carried the id: scrolling
    // through that region dropped the highlight entirely instead of leaving it
    // on the parent.
    fixture.componentInstance.links.set([
      { id: 'intro', label: 'Introduction' },
      {
        id: 'usage',
        label: 'Usage',
        children: [{ id: 'basic', label: 'Basic', children: [{ id: 'deeper', label: 'Deeper' }] }],
      },
    ]);
    fixture.detectChanges();

    // Only the two levels the template draws exist as links.
    expect(links().map(a => a.getAttribute('href'))).toEqual([`${path()}#intro`, `${path()}#usage`, `${path()}#basic`]);

    // The cursor is past every target, including the grandchild's.
    placeTargets({ intro: -300, usage: -200, basic: -100, deeper: -50 });

    expect(activeIds()).toEqual(['basic']);
  });
});

describe('WrAnchor under a localized catalog', () => {
  it('names the landmark from the catalog', async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        { provide: WrScroll, useValue: { to: vi.fn() } },
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();

    const host = (fixture.nativeElement as HTMLElement).querySelector('wr-anchor')!;
    expect(host.getAttribute('aria-label')).toBe('Содержание');

    fixture.destroy();
  });
});

describe('WrAnchor stylesheet', { timeout: COMPILE_TIMEOUT }, () => {
  it('draws the active bar as the same border as the rail, ending where the rail ends', () => {
    const css = compileSass(`@use 'anchor/styles';`);
    const bodies = (selector: string): string =>
      [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
        .filter(([, list]) => list.trim().endsWith(selector))
        .map(([, , body]) => body)
        .join('');

    expect(bodies('.wr-anchor')).toContain('border-inline-start: 1.5px solid var(--wr-anchor-border);');
    expect(bodies('.wr-anchor')).toContain('padding-inline-start: 0.875rem;');
    expect(bodies('.wr-anchor__link::before')).toContain('border-inline-start: 1.5px solid transparent;');
    expect(bodies('.wr-anchor__link::before')).toContain('inset-inline-end: calc(100% + 0.875rem);');
    expect(bodies('.wr-anchor__list--nested .wr-anchor__link::before')).toContain(
      'inset-inline-end: calc(100% + 1.75rem);'
    );
  });
});
