/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  type ElementRef,
  ViewEncapsulation,
  afterNextRender,
  afterRenderEffect,
  computed,
  contentChildren,
  effect,
  forwardRef,
  inject,
  input,
  model,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import { WrBadge } from 'ngwr/badge';
import { WrIcon } from 'ngwr/icon';
import { wrCheckStyles } from 'ngwr/utils';

import { WrTab } from './tab';
import { WR_TABS, WR_TABS_ROUTING } from './tokens';
import type { WrTabsContext, WrTabsOrientation, WrTabsSize } from './types';

/**
 * Instance counter for the header / panel ids. Deterministic under prerender,
 * unlike `wrRandomId()` — the same reason `wr-sidebar` and `wr-mention` count.
 *
 * The ids used to be built from the tab key alone, so two `<wr-tabs>` on one
 * page that both name a tab `key="overview"` emitted the same
 * `wr-tab-overview-header` twice, and the second group's `aria-labelledby`
 * resolved to the FIRST group's tab. A key is documented as parent-scoped, so
 * it is the parent that has to make it unique document-wide.
 */
let tabsUid = 0;

/**
 * A tab key as an id fragment: anything outside `[A-Za-z0-9_-]` becomes `-`.
 * These ids land in `aria-controls` / `aria-labelledby`, which are
 * space-separated IDREF lists — `key="my tab"` emitted
 * `aria-controls="wr-tab-my tab-panel"`, two tokens, neither of which resolves.
 *
 * Two keys differing only outside that set collapse to one fragment; the
 * instance counter keeps that inside a single group, where the keys are the
 * consumer's own to keep apart.
 */
function idFragment(key: string): string {
  return key.replace(/[^A-Za-z0-9_-]/g, '-');
}

/**
 * Tabbed container. Two modes depending on the child `<wr-tab>`
 * definitions:
 *
 * - **Content** — children project body content; the parent renders an
 *   active-tab panel automatically.
 * - **Router** — any child with `routerLink` switches the whole strip
 *   into router mode; the parent skips its panel so the consumer can
 *   drop a `<router-outlet>` after it. That mode needs the `WrTabsRouting`
 *   directive from `ngwr/tabs/router` alongside `WrTabs` in `imports: []`
 *   — the strip itself names no `@angular/router` symbol, which is what
 *   keeps a content-only strip free of the router.
 *
 * @example
 * ```html
 * <!-- content tabs -->
 * <wr-tabs [(active)]="key">
 *   <wr-tab key="one" title="One">First panel</wr-tab>
 *   <wr-tab key="two" title="Two">Second panel</wr-tab>
 * </wr-tabs>
 *
 * <!-- router tabs: imports: [WrTabs, WrTab, WrTabsRouting] -->
 * <wr-tabs>
 *   <wr-tab title="Overview" routerLink="overview" />
 *   <wr-tab title="Details" routerLink="details" />
 * </wr-tabs>
 * <router-outlet />
 * ```
 *
 * @see https://ngwr.dev/reference/components/tabs
 */
@Component({
  selector: 'wr-tabs',
  templateUrl: './tabs.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-tabs',
    '[class.wr-tabs--fade-start]': 'canScrollStart()',
    '[class.wr-tabs--fade-end]': 'canScrollEnd()',
    '[class.wr-tabs--sm]': "size() === 'sm'",
    '[class.wr-tabs--lg]': "size() === 'lg'",
    '[class.wr-tabs--vertical]': "orientation() === 'vertical'",
  },
  imports: [NgTemplateOutlet, WrBadge, WrIcon],
  providers: [
    {
      provide: WR_TABS,
      // eslint-disable-next-line @angular-eslint/no-forward-ref
      useExisting: forwardRef(() => WrTabs),
    },
  ],
})
export class WrTabs implements WrTabsContext {
  /** Two-way bindable active tab key (content mode). */
  readonly active = model<string | null>(null);

  /** Visual size variant. */
  readonly size = input<WrTabsSize>('md');

  /**
   * Axis of the strip. `vertical` stacks the tabs at the inline start with the
   * panel beside them, and ArrowUp / ArrowDown walk the strip instead of
   * ArrowLeft / ArrowRight. A vertical strip scrolls only when the host has a
   * bounded height.
   *
   * @default 'horizontal'
   */
  readonly orientation = input<WrTabsOrientation>('horizontal');

  /**
   * Content mode only: render each panel on its first visit and keep it in the
   * DOM, hidden while its tab is inactive, so a form, a scroll position or a
   * chart survives a tab switch. Router mode is out of scope: it renders no panel and ignores this.
   *
   * @default false
   */
  readonly keepMounted = input(false, { transform: coerceBooleanProperty });

  protected readonly tabs = contentChildren(WrTab);

  private readonly visited = signal<ReadonlySet<string>>(new Set());

  /** Keep-mounted mode: the tabs whose panel is rendered, in tab order. */
  protected readonly mountedTabs = computed(() => {
    const visited = this.visited();
    const active = this.activeTab();
    return this.tabs().filter(t => t === active || visited.has(t.key()));
  });

  /** Whether the tab's panel is in the DOM, so `aria-controls` never dangles in keep-mounted mode. */
  protected isPanelRendered(tab: WrTab): boolean {
    return !this.keepMounted() || this.mountedTabs().includes(tab);
  }

  private readonly dir = inject(Directionality, { optional: true });

  /**
   * Reading direction of the strip. `Directionality` is root-provided, so this
   * always resolves — `optional` only guards a consumer who has deliberately
   * torn the provider out. It reads the document once at construction; a
   * subtree that overrides the direction does it with the CDK's `Dir`
   * directive, which writes `valueSignal`, so the read stays reactive.
   */
  private readonly isRtl = computed(() => this.dir?.valueSignal() === 'rtl');

  /**
   * The routing adapter, when `WrTabsRouting` from `ngwr/tabs/router` is in the
   * consumer's `imports`. `null` is the default and the whole point: the strip
   * has no `@angular/router` import of its own, so a content-only tab strip
   * costs no router bytes.
   */
  private readonly routing = inject(WR_TABS_ROUTING, { optional: true });

  /**
   * When any child has a routerLink, the whole strip switches to router mode.
   *
   * Throws rather than degrading when the adapter is missing. Falling back to
   * content mode would render the tabs as `<button>`s that navigate nowhere and
   * open an empty panel — a strip that looks right and does nothing, with the
   * one missing import unnamed. The route is what selects a tab here, so there
   * is no half of this that still works.
   */
  protected readonly isRouter = computed(() => {
    const isRouter = this.tabs().some(t => t.routerLink() !== null);
    if (isRouter && !this.routing) {
      throw new Error(
        '<wr-tabs>: a <wr-tab> sets `routerLink`, but no routing adapter is provided. ' +
          "Add `WrTabsRouting` from 'ngwr/tabs/router' to the `imports` of the component that " +
          'declares this strip.'
      );
    }
    return isRouter;
  });

  /** Content-mode: the tab whose key matches `active()` (or the first tab if none yet). */
  protected readonly activeTab = computed(() => {
    const key = this.active();
    const tabs = this.tabs();
    if (tabs.length === 0) return null;
    // Same fallback as the seed: landing on a disabled tab leaves the strip
    // with no tab stop at all.
    return tabs.find(t => t.key() === key) ?? tabs.find(t => !t.disabled()) ?? tabs[0];
  });

  /**
   * Content mode: the one tab in the tab order. The active tab, or the first
   * enabled one while the active tab is disabled: its panel stays up and
   * `active` keeps its key, but a disabled button cannot hold the stop.
   */
  protected readonly contentStop = computed(() => {
    const active = this.activeTab();
    if (active && !active.disabled()) return active;
    return this.tabs().find(t => !t.disabled()) ?? null;
  });

  /**
   * Router mode: the one tab in the tab order — the tab the route selects, else
   * the first enabled one, so a URL no tab matches still leaves the strip
   * reachable. The roving stop content mode keeps; without it every router tab
   * was a Tab stop of its own.
   */
  protected readonly routerStop = computed(() => {
    const enabled = this.tabs().filter(t => !t.disabled());
    return enabled.find(t => t.routerActive()) ?? enabled[0] ?? null;
  });

  // WrTabsContext

  activate(key: string): void {
    this.active.set(key);
  }

  register(): void {
    // Deliberately a no-op. A `WrTab` calls this from its own constructor,
    // where its `key` signal input is not bound yet — so it would report the
    // generated default and this parent would write THAT into `active`. The
    // effect below seeds from `tabs()`, by which point the inputs are real.
  }

  unregister(): void {
    // No-op: contentChildren handles removal.
  }

  // Template handlers

  protected readonly stripRef = viewChild<ElementRef<HTMLElement>>('strip');

  /** Whether the strip is scrolled away from its start / end — drives the edge fades. */
  protected readonly canScrollStart = signal(false);
  protected readonly canScrollEnd = signal(false);

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('tabs');
    // Seed `active` with the first tab's key, once the content children exist.
    // Without this the model writes back a generated id like
    // `wr-tab-b1crta5aix0v`: the strip still highlighted the right tab, because
    // `activeTab()` falls back to `tabs[0]`, so the only visible symptom was a
    // two-way binding holding a key the consumer had never heard of.
    //
    // `previousKeys` is what the last run saw. The first runs can see a `[key]`
    // binding still on its generated default — measured with keys bound inside
    // an `@for` — so "the bound key is not among the tabs" cannot mean "removed"
    // on its own: it would throw away a key the consumer bound before its tab
    // had bound its own. The same memory is what lets a seed that landed on a
    // generated default correct itself once the real keys arrive.
    let previousKeys: ReadonlySet<string> = new Set();
    effect(() => {
      const tabs = this.tabs();
      const keys = tabs.map(t => t.key());
      const key = this.active();
      // Also re-seed when the active tab LEAVES the list. `activeTab()` falls
      // back on its own, so the strip showed the fallback while `[(active)]`
      // kept the gone key: a host persisting the selection saved a tab that no
      // longer existed, and a tab later added under that key took the
      // selection back without anyone asking. A key the list has never held is
      // left alone — that is a tab still on its way, not one that went.
      const removed = key !== null && previousKeys.has(key) && !keys.includes(key);
      previousKeys = new Set(keys);
      // The first ENABLED tab, not the first tab. Every other path already
      // skips a disabled one — `onStripKeydown` filters them out and
      // `onTabClick` returns early — so a strip whose first tab is behind a
      // flag seeded `active` to a key nothing can select: the roving stop is
      // `tab === activeTab() && !tab.disabled()`, which no button then
      // satisfied, and the whole strip left the tab order.
      if (tabs.length > 0 && (key === null || removed)) {
        this.active.set((tabs.find(t => !t.disabled()) ?? tabs[0]).key());
      }
    });

    effect(() => {
      const key = this.activeTab()?.key();
      if (!this.keepMounted() || key === undefined) return;
      const seen = untracked(this.visited);
      if (!seen.has(key)) this.visited.set(new Set(seen).add(key));
    });

    const destroyRef = inject(DestroyRef);
    // The fades are measured on the strip's own axis, so a flipped orientation re-reads them.
    afterRenderEffect(() => {
      this.orientation();
      this.updateFades();
    });
    afterNextRender(() => {
      const el = this.stripRef()?.nativeElement;
      if (!el) return;
      const update = (): void => this.updateFades();
      // Re-evaluate when the strip's size changes (e.g. the container narrows
      // and the tabs start overflowing).
      if (typeof ResizeObserver !== 'undefined') {
        const resized = new ResizeObserver(update);
        resized.observe(el);
        destroyRef.onDestroy(() => resized.disconnect());
      }
      // Tabs that come, go or are relabelled change the overflow without resizing the strip.
      if (typeof MutationObserver !== 'undefined') {
        const changed = new MutationObserver(update);
        changed.observe(el, { childList: true, characterData: true, subtree: true });
        destroyRef.onDestroy(() => changed.disconnect());
      }
    });
  }

  /** Recompute which edges can scroll, from the strip's scroll metrics. @internal */
  protected updateFades(): void {
    const el = this.stripRef()?.nativeElement;
    if (!el) return;
    if (this.orientation() === 'vertical') {
      const maxBlock = el.scrollHeight - el.clientHeight;
      const scrolledBlock = Math.max(el.scrollTop, 0);
      this.canScrollStart.set(scrolledBlock > 1);
      this.canScrollEnd.set(maxBlock > 1 && scrolledBlock < maxBlock - 1);
      return;
    }
    const max = el.scrollWidth - el.clientWidth;
    // Distance from the INLINE start, which is what the two fades mean.
    // `scrollLeft` is 0 at the inline start in BOTH directions and counts away
    // from it — up in LTR, DOWN into negatives under `dir="rtl"` (the CSSOM
    // model every engine Angular 22 supports now implements; the legacy
    // "reversed"/"normal" RTL conventions are gone). Read raw, the RTL value
    // said "never scrolled from the start, always more to come" at every
    // position: the end fade was pinned on and the start fade never appeared.
    //
    // Clamped rather than `Math.abs`, because an elastic overscroll reports a
    // value of the WRONG sign at the start edge — a rubber-band past the start
    // is still the start, and `abs` would light the start fade there in LTR too.
    const scrolled = this.isRtl() ? Math.max(-el.scrollLeft, 0) : Math.max(el.scrollLeft, 0);
    this.canScrollStart.set(scrolled > 1);
    this.canScrollEnd.set(max > 1 && scrolled < max - 1);
  }

  /** `wrFocusFirstInvalid` asks for a field in a kept panel. */
  protected reveal(tab: WrTab, event: Event): void {
    if (tab === this.activeTab() || tab.disabled()) return;
    this.activate(tab.key());
    event.preventDefault();
  }

  protected onTabClick(tab: WrTab): void {
    if (tab.disabled()) return;
    if (!this.isRouter()) this.activate(tab.key());
  }

  /**
   * Click on a router tab's anchor. The anchor carries a real `href`, so a
   * modified or middle click is left alone and the browser opens it the way it
   * opens any link; only a plain left click is turned into a navigation.
   */
  protected onRouterTabClick(tab: WrTab, event: MouseEvent): void {
    tab.navigate(event);
  }

  /**
   * Space on a router tab. The anchor answers Enter on its own, as a link does,
   * but `role="tab"` promises Space as well (WAI-ARIA APG), and on a bare link
   * Space scrolls the page instead. Routed through a real click so the one
   * navigation path above handles both keys.
   */
  protected onRouterTabSpace(event: Event): void {
    event.preventDefault();
    (event.currentTarget as HTMLElement).click();
  }

  /** Per-instance prefix, so keys only have to be unique within one group. */
  private readonly uid = ++tabsUid;

  /** Header id for `aria-labelledby` on the panel. @internal */
  headerId(key: string): string {
    return `wr-tabs-${this.uid}-tab-${idFragment(key)}-header`;
  }

  /** Panel id for `aria-controls` on the tab header. @internal */
  panelId(key: string): string {
    return `wr-tabs-${this.uid}-tab-${idFragment(key)}-panel`;
  }

  /** Arrow (Left / Right, or Up / Down when vertical), Home and End keyboard navigation on the tab strip. */
  protected onStripKeydown(event: KeyboardEvent): void {
    const tabs = this.tabs().filter(t => !t.disabled());
    if (tabs.length === 0) return;

    // Alt, Ctrl and Meta with an arrow belong to the browser (history, tab and word jumps).
    if (event.key.startsWith('Arrow') && (event.altKey || event.ctrlKey || event.metaKey)) return;

    // Step from where FOCUS is, not from what is active.
    //
    // In router mode nothing ever moves `active` — `onTabClick` and this
    // handler both gate `activate()` on `!isRouter()`, because the route is
    // what selects a tab there. Reading the neighbour off `activeTab()`
    // therefore recomputed the same `idx` on every press, and ArrowRight
    // walked from the first tab to the second and stayed there for the rest of
    // the session. In manual mode focus and activation move together, so the
    // two readings agree and nothing changes.
    const strip = this.stripRef()?.nativeElement;
    const focused = strip?.ownerDocument.activeElement;
    const focusedIdx =
      focused instanceof HTMLElement && strip?.contains(focused)
        ? tabs.findIndex(t => this.headerId(t.key()) === focused.id)
        : -1;
    const stop = this.contentStop();
    const idx = focusedIdx >= 0 ? focusedIdx : stop ? tabs.indexOf(stop) : -1;
    // The two neighbours in DOM order, wrapping at the ends.
    const forward = idx < tabs.length - 1 ? idx + 1 : 0;
    const backward = idx > 0 ? idx - 1 : tabs.length - 1;
    const rtl = this.isRtl();
    const vertical = this.orientation() === 'vertical';
    let nextIdx: number;

    // Only the arrows of the strip's own axis move focus (WAI-ARIA APG): the
    // other pair is left to the page.
    const offAxis = vertical ? ['ArrowLeft', 'ArrowRight'] : ['ArrowUp', 'ArrowDown'];
    if (offAxis.includes(event.key)) return;

    switch (event.key) {
      case 'ArrowDown':
        nextIdx = forward;
        break;
      case 'ArrowUp':
        nextIdx = backward;
        break;
      // Arrow keys follow VISUAL order (WAI-ARIA APG). The strip is mirrored
      // under `dir="rtl"`, so ArrowRight moves toward the visual right, which is
      // the PREVIOUS tab there.
      case 'ArrowRight':
        nextIdx = rtl ? backward : forward;
        break;
      case 'ArrowLeft':
        nextIdx = rtl ? forward : backward;
        break;
      // Home / End name a position in the tab list — first and last — not a
      // physical edge, so they read the same in both directions.
      case 'Home':
        nextIdx = 0;
        break;
      case 'End':
        nextIdx = tabs.length - 1;
        break;
      default:
        return;
    }

    event.preventDefault();
    const next = tabs[nextIdx];
    if (!this.isRouter()) this.activate(next.key());
    // Move focus to the corresponding header element.
    const headerEl = this.stripRef()?.nativeElement.querySelector<HTMLElement>(
      `#${CSS.escape(this.headerId(next.key()))}`
    );
    headerEl?.focus({ focusVisible: true });
  }
}
