/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ConfigurableFocusTrapFactory, type FocusTrap, FocusTrapFactory, FocusMonitor } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import type { GlobalPositionStrategy, OverlayRef, OverlaySizeConfig } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  type EmbeddedViewRef,
  EnvironmentInjector,
  Injector,
  PLATFORM_ID,
  Renderer2,
  TemplateRef,
  ViewContainerRef,
  ViewEncapsulation,
  afterEveryRender,
  afterNextRender,
  computed,
  contentChild,
  effect,
  inject,
  input,
  model,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { useI18nText } from 'ngwr/i18n';
import {
  WR_OVERLAY,
  WrOverlayOrder,
  WrScrollBlock,
  wrFocusOverlay,
  wrFollowDirection,
  wrHoldOverlayClose,
} from 'ngwr/overlay';
import { WrPlatform } from 'ngwr/platform';
import {
  wrIsComposing,
  wrToClassList,
  wrCheckStyles,
  type WrClassInput,
  wrRestoreFocus,
  wrSetAttribute,
} from 'ngwr/utils';

import { WrDrawerTitle } from './directives/drawer-title';
import { drawerHasFocus, focusIsLost } from './drawer-focus';
import type { WrDrawerAutoFocus, WrDrawerPosition } from './types';

/**
 * Side panel that slides in from an edge of the viewport. Two-way binds
 * `open` and renders into a CDK overlay so it sits above page content.
 *
 * Compose the body with `<wrDrawerTitle>`, `<wrDrawerContent>`, and
 * `<wrDrawerFooter>` directives.
 *
 * @example
 * ```html
 * <wr-drawer [(open)]="settingsOpen" position="right" width="24rem">
 *   <h2 wrDrawerTitle>Settings</h2>
 *   <div wrDrawerContent>...</div>
 *   <div wrDrawerFooter>
 *     <wr-btn wrDrawerClose>Close</wr-btn>
 *   </div>
 * </wr-drawer>
 * ```
 *
 * @see https://ngwr.dev/reference/components/drawer
 */
@Component({
  selector: 'wr-drawer',
  templateUrl: './drawer.html',
  encapsulation: ViewEncapsulation.None,
  // A BOUND display rather than a static `style` attribute: Angular writes a
  // binding through `style.setProperty`, which no CSP governs, while a real
  // `style="…"` attribute is refused under `style-src 'self'` — and this host
  // would then lay out an empty box in the middle of the content.
  host: {
    class: 'wr-drawer',
    '[class.wr-drawer--docked]': 'open() && docks()',
    '[style.display]': "open() && docks() ? null : 'none'",
  },
})
export class WrDrawer {
  /** Two-way bindable open state. */
  readonly open = model<boolean>(false);

  /** Side the drawer slides in from. @default 'right' */
  readonly position = input<WrDrawerPosition>('right');

  /** Width when position is left/right. Any CSS length. @default '20rem' */
  readonly width = input<string>('20rem');

  /** Height when position is top/bottom. Any CSS length. @default '16rem' */
  readonly height = input<string>('16rem');

  /**
   * Upper cap on height (top/bottom positions). Useful for bottom sheets
   * that should grow with content up to a viewport-relative max.
   * Any CSS length. @default null (no cap)
   */
  readonly maxHeight = input<string | null>(null);

  /**
   * Round the leading corners — the edge facing the viewport interior.
   * Common bottom-sheet styling. @default false
   */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  /**
   * Pad the trailing edge with `env(safe-area-inset-*)` so content
   * doesn't sit under the iOS home indicator. @default false
   */
  readonly safeArea = input(false, { transform: coerceBooleanProperty });

  /**
   * Show the dimming backdrop, and with it make the drawer MODAL: focus is
   * trapped inside, the panel is announced with `aria-modal="true"`, and the
   * page behind it does not scroll.
   *
   * `false` makes it a NON-MODAL side panel (since v15). The page stays
   * clickable, scrollable and reachable with Tab; the panel keeps
   * `role="dialog"` without `aria-modal`. Focus still moves into it on open,
   * Escape closes it unless focus has moved on to the page, and on close
   * focus goes back to the opener unless the reader has moved on likewise.
   * A change while the drawer is open takes effect at once. @default true
   */
  readonly hasBackdrop = input(true, { transform: coerceBooleanProperty });

  /** Close when the backdrop is clicked. @default true */
  readonly closeOnBackdropClick = input(true, { transform: coerceBooleanProperty });

  /** Close on Escape. @default true */
  readonly closeOnEscape = input(true, { transform: coerceBooleanProperty });

  /**
   * Keep the drawer open while `true`: Escape, a backdrop click, the dismiss
   * button and every `[wrDrawerClose]` inside do nothing, so an answer that
   * arrives late still has a drawer to show its error in. The dismiss button is
   * `disabled` meanwhile and a `[wrDrawerClose]` host is marked `aria-disabled`.
   * Setting `open` to `false` yourself still closes it. A drawer opened by
   * `WrDrawerManager` takes `WrDrawerRef.keepOpenWhile()` instead.
   * @default false
   */
  readonly keepOpen = input(false, { transform: coerceBooleanProperty });

  /**
   * Show a dismiss (×) button in the panel's top-right corner. Set `false` when
   * the projected content supplies its own close affordance. @default true
   */
  readonly closable = input(true, { transform: coerceBooleanProperty });

  /** Accessible name for the dismiss button. Falls back to `drawer.close`. */
  readonly closeLabel = input<string | null>(null);

  /**
   * Accessible name for a drawer that shows no title, written as `aria-label` on the
   * panel. A `[wrDrawerTitle]` in the content wins: the panel is then named by it
   * through `aria-labelledby` and carries no `aria-label`.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * Extra CSS classes for the drawer's panel — the box that slides in.
   *
   * On the panel rather than on the CDK pane, because that is the element
   * `WrDrawerManager.open({ panelClass })` styles too: there the content IS the
   * pane, so one name has to mean the same surface on both paths.
   */
  readonly panelClass = input<WrClassInput>(null);

  /**
   * Where the global toast stack paints while the drawer is open. `'below'`
   * keeps it under the drawer and its backdrop. Read when the drawer opens.
   * @default 'above'
   */
  readonly toasts = input<'above' | 'below'>('above');

  /**
   * Where focus goes when the drawer opens: `'dialog'` focuses the panel itself
   * with no ring so the first Tab reaches the first control, `'first-tabbable'`
   * focuses the first tabbable element, `false` moves nothing. An element
   * marked `cdkFocusInitial` wins in every mode. Read when the drawer opens.
   * @default 'dialog'
   */
  readonly autoFocus = input<WrDrawerAutoFocus>('dialog');

  /**
   * A media query. While it matches, an open drawer is drawn in the page
   * instead of over it: the `<wr-drawer>` element becomes a column of `width`
   * where it stands in your markup, beside its siblings, with no overlay, no
   * backdrop, no focus trap and no scroll lock, and its panel sticks to the top
   * of the viewport. While it does not match, the drawer is the usual overlay.
   * Crossing the breakpoint moves an open drawer between the two without
   * closing it.
   *
   * Docked, the element is a `complementary` landmark named by its title,
   * Escape closes it while focus is inside, and focus moves in on open and
   * back to the opener on close as it does for a drawer without a backdrop.
   * Only `left` and `right` dock; `top` and `bottom` ignore it. Nothing docks
   * on the server.
   *
   * @default null
   */
  readonly dockAt = input<string | null>(null);

  protected readonly resolvedCloseLabel = useI18nText(this.closeLabel, 'drawer.close', 'Close drawer');

  protected readonly panelTpl = viewChild.required(TemplateRef);

  private readonly dockOutlet = viewChild.required('dock', { read: ViewContainerRef });

  private readonly closeButton = viewChild<ElementRef<HTMLButtonElement>>('closeButton');

  /**
   * A projected `[wrDrawerTitle]`, if the consumer gave one.
   *
   * The dismiss button is corner chrome positioned at a fixed
   * `inset-block-start` chosen to centre it on the TITLE's first line. With no
   * title the content starts at the top of the panel and runs underneath it: on
   * a bare `<wr-drawer><nav /></wr-drawer>` the button covered the first menu
   * row by 24×16 px, and `elementFromPoint` at the button's centre returned the
   * button, so that corner of the first item was unclickable. The panel has to
   * know, because only the panel can reserve the space.
   */
  private readonly projectedTitle = contentChild(WrDrawerTitle);

  protected panelClasses(): string {
    const parts = ['wr-drawer__panel', `wr-drawer__panel--${this.position()}`];
    if (this.rounded()) parts.push('wr-drawer__panel--rounded');
    if (this.safeArea()) parts.push('wr-drawer__panel--safe-area');
    if (this.closable()) parts.push('wr-drawer__panel--closable');
    // Only when there is something to collide with: a closable drawer with a
    // title already clears the button, and an unclosable one has no button.
    if (this.closable() && !this.projectedTitle()) parts.push('wr-drawer__panel--untitled');
    if (this.docks()) parts.push('wr-drawer__panel--docked');
    return wrToClassList(parts, this.panelClass()).join(' ');
  }

  private readonly platform = inject(WrPlatform);
  private readonly renderer = inject(Renderer2);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;

  /** Whether an open drawer is drawn in the page rather than over it. */
  protected readonly docks = computed(() => {
    const query = this.dockAt();
    const pos = this.position();
    return !!query && (pos === 'left' || pos === 'right') && this.platform.media(query)();
  });

  private readonly focusMonitor = inject(FocusMonitor);
  private readonly overlay = inject(WR_OVERLAY);
  private readonly order = inject(WrOverlayOrder);
  private readonly scrollBlock = inject(WrScrollBlock);
  private readonly vcr = inject(ViewContainerRef);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly focusTrapFactory = inject(ConfigurableFocusTrapFactory);
  private readonly plainFocusTrapFactory = inject(FocusTrapFactory);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /**
   * The reading direction the open drawer has to keep up with, resolved off the
   * ENVIRONMENT injector rather than this component's.
   *
   * That is where the CDK read it: `createOverlayRef` takes `Directionality`
   * from the `Overlay`'s own injector, which `WR_OVERLAY` parents to the
   * application's, so a node-level CDK `[dir]` is never in the chain. A
   * panel is not IN that island either — it is appended to the overlay
   * container on `<body>` — so following the node injector would not follow the
   * ref at all: it would rewrite a correctly-stamped panel to the island's
   * direction one pass after it opened, and `WrDrawerManager`, a root service
   * with no island to read, could never do the same. Two halves of one
   * component, same panel classes, same stylesheet, two answers.
   *
   * `null` never happens in an app — `Directionality` is root-provided — but a
   * bare `TestBed` should still get a drawer that opens, with nothing ambient
   * to follow.
   */
  private readonly dir = inject(EnvironmentInjector).get(Directionality, null);

  private overlayRef: OverlayRef | null = null;
  private dockView: EmbeddedViewRef<unknown> | null = null;
  private stopDockKeys: (() => void) | null = null;
  private focusTrap: FocusTrap | null = null;
  private previouslyFocused: HTMLElement | null = null;
  /** Whether the open panel is modal — `hasBackdrop` as it was when it opened. */
  private modal = true;
  /** The side the open overlay sits on. */
  private side: WrDrawerPosition = 'right';

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('drawer');
    effect(() => {
      if (this.open()) {
        this.show();
      } else {
        this.close();
      }
    });
    // Written here, not bound: focus has to leave the button before it is disabled.
    effect(() => {
      const held = this.keepOpen();
      const button = this.closeButton()?.nativeElement;
      if (button) wrHoldOverlayClose(button, this.surface(), held);
    });
    afterEveryRender(() => this.syncLabel());
    this.destroyRef.onDestroy(() => this.close());
  }

  /**
   * @internal What the user's own dismissals call: Escape, the backdrop, the
   * dismiss button and `[wrDrawerClose]`. Does nothing under `keepOpen`.
   */
  dismiss(): void {
    if (!untracked(this.keepOpen)) this.open.set(false);
  }

  /**
   * Point the panel's `aria-labelledby` at the CURRENT `[wrDrawerTitle]`.
   *
   * Re-resolved after every render rather than once when the drawer opens,
   * because the title element is projected content and can come and go while
   * the drawer stays open — an `@if` around it, or a heading that only exists
   * once the data arrives. A one-shot lookup leaves the attribute naming an
   * element that has been removed or replaced, and a dangling reference is not
   * a name: the dialog is announced as unnamed, with nothing on screen to say
   * so. A missing title clears the attribute for the same reason.
   */
  private syncLabel(): void {
    const host = this.surface();
    if (!host) return;

    const titleEl = host.querySelector<HTMLElement>('[wrDrawerTitle], [wr-drawer-title]');
    wrSetAttribute(host, 'aria-labelledby', titleEl?.id);
    wrSetAttribute(host, 'aria-label', titleEl ? null : this.ariaLabel());
  }

  private positionStrategy(pos: WrDrawerPosition): GlobalPositionStrategy {
    const strategy = this.overlay
      .position()
      .global()
      [pos === 'left' ? 'left' : pos === 'right' ? 'right' : 'centerHorizontally']();

    if (pos === 'top') strategy.top();
    else if (pos === 'bottom') strategy.bottom();
    else strategy.centerVertically();
    return strategy;
  }

  private size(pos: WrDrawerPosition): OverlaySizeConfig {
    const isHorizontal = pos === 'left' || pos === 'right';
    return {
      width: isHorizontal ? this.width() : '100vw',
      height: isHorizontal ? undefined : this.height(),
      maxHeight: isHorizontal ? undefined : (this.maxHeight() ?? undefined),
    };
  }

  /**
   * Carry `position`, `width`, `height` and `maxHeight` over to the open
   * overlay. The CDK reads them once, in `create()`.
   */
  private syncOverlay(ref: OverlayRef): void {
    const pos = this.position();
    if (pos !== this.side) {
      ref.removePanelClass(`wr-drawer-overlay--${this.side}`);
      ref.addPanelClass(`wr-drawer-overlay--${pos}`);
      this.side = pos;
      ref.updatePositionStrategy(this.positionStrategy(pos));
    }
    ref.updateSize(this.size(pos));
  }

  /** The element that carries the role, the name and the focus: the overlay pane, or the host when docked. */
  private surface(): HTMLElement | null {
    return this.overlayRef?.overlayElement ?? (this.dockView ? this.host : null);
  }

  private surfaceHasFocus(): boolean {
    const active = this.isBrowser ? document.activeElement : null;
    return !!active && !!this.surface()?.contains(active);
  }

  /**
   * Draw the open drawer where its inputs say, or carry them over to the one
   * already drawn. A drawer that is open in the other form, or with the other
   * `hasBackdrop`, is built again around the same projected content: the CDK
   * reads the backdrop once, in `create()`.
   */
  private show(): void {
    // A server's overlay outlives hydration when the browser docks: it makes no container of its own to replace it.
    if (!this.isBrowser) return;

    const dock = this.docks();
    const modal = this.hasBackdrop();

    if (dock && this.dockView) {
      this.syncDock();
      return;
    }
    if (!dock && this.overlayRef && this.modal === modal) {
      this.syncOverlay(this.overlayRef);
      return;
    }

    const moving = !!this.surface();
    const active = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    // The focused element inside a drawer that moves: it moves along.
    const kept = moving && active && this.surfaceHasFocus() ? active : null;
    if (!moving) this.previouslyFocused = active;

    this.tearDown();
    if (dock) this.openDock();
    else this.openOverlay(modal, moving);

    const surface = this.surface();
    if (!surface || !this.focusTrap) return;
    if (!moving) {
      wrFocusOverlay(surface, this.focusTrap, this.autoFocus(), this.injector);
      return;
    }
    // The page behind a modal is inert, so focus cannot stay out there.
    if (!kept && (dock || !modal)) return;
    const trap = this.focusTrap;
    afterNextRender(
      () => {
        if (kept && surface.contains(kept)) kept.focus({ preventScroll: true });
        else if (surface.isConnected) wrFocusOverlay(surface, trap, this.autoFocus() || 'dialog', this.injector);
      },
      { injector: this.injector }
    );
  }

  private openDock(): void {
    this.dockView = this.dockOutlet().createEmbeddedView(this.panelTpl());
    this.syncDock();
    this.host.setAttribute('role', 'complementary');

    this.focusTrap = this.plainFocusTrapFactory.create(this.host, true);
    // On the document, after the overlays' own dispatcher on `<body>`: an Escape
    // that closed a select opened from inside the panel arrives here prevented.
    this.stopDockKeys = this.renderer.listen('document', 'keydown', (event: KeyboardEvent) => {
      if (event.key !== 'Escape' || event.defaultPrevented || wrIsComposing(event)) return;
      if (!untracked(this.closeOnEscape) || !(event.target instanceof Node) || !this.host.contains(event.target))
        return;
      event.preventDefault();
      this.dismiss();
    });
  }

  private syncDock(): void {
    this.host.style.setProperty('width', this.width());
  }

  private openOverlay(modal: boolean, moving: boolean): void {
    const pos = this.position();
    this.side = pos;
    this.modal = modal;

    this.overlayRef = this.overlay.create({
      positionStrategy: this.positionStrategy(pos),
      hasBackdrop: modal,
      backdropClass: 'wr-drawer-backdrop',
      panelClass: ['wr-drawer-overlay', `wr-drawer-overlay--${pos}`],
      // A non-modal panel leaves the page scrolling under it: nothing covers
      // the page, so a blocked scroll would only freeze what the reader can
      // still see and click.
      scrollStrategy: modal ? this.scrollBlock.strategy() : this.overlay.scrollStrategies.noop(),
      // The CDK hands Escape to the topmost overlay wherever focus is. That is
      // right for a modal, where focus cannot be anywhere else, and wrong for a
      // panel beside a live page: an Escape meant for a field on the page
      // closed the drawer. Declined, the key walks on to the next overlay.
      // Focus on `<body>` still counts: a click on the panel's own text
      // focuses nothing, so that is where a reader inside it usually is.
      eventPredicate: modal ? undefined : () => drawerHasFocus(this.overlayRef) || focusIsLost(),
      ...this.size(pos),
    });

    // `position` is PHYSICAL — a `left` drawer is on the physical left in either
    // direction — and it takes BOTH halves of the follower to keep it that way.
    // The CDK places the panel with `justify-content` on a host it also writes
    // `dir` to, and that host is a flex row, so the attribute alone reverses the
    // main axis and slides a `left` drawer across to the right; `apply()`'s own
    // RTL branch swaps `flex-start` for `flex-end` to cancel exactly that. So
    // the `setDirection()` + `updatePosition()` pair leaves the panel where it
    // is and only re-resolves what the panel's own logical CSS reads — which is
    // the whole point, since the direction inside the drawer really did change.
    wrFollowDirection(this.overlayRef, this.dir, this.injector);

    const portal = new TemplatePortal(this.panelTpl(), this.vcr);
    this.overlayRef.attach(portal);
    this.overlayRef.detachments().subscribe(this.order.add(this.overlayRef.hostElement, this.toasts()));

    const host = this.overlayRef.overlayElement;
    // A drawer that was open already does not slide in a second time.
    if (moving) host.querySelector<HTMLElement>('.wr-drawer__panel')?.style.setProperty('animation', 'none');
    host.setAttribute('role', 'dialog');
    if (modal) host.setAttribute('aria-modal', 'true');
    // Non-modal: a trap with no anchors and no inert strategy, which only
    // moves focus in — `cdkFocusInitial` honoured the same way — and then
    // lets Tab carry on out into the page.
    this.focusTrap = modal ? this.focusTrapFactory.create(host) : this.plainFocusTrapFactory.create(host, true);

    if (this.closeOnBackdropClick()) {
      this.overlayRef
        .backdropClick()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe(() => this.dismiss());
    }

    // Always subscribed: CDK hands a key to the topmost overlay with a subscriber,
    // so without one Escape reaches the overlay underneath.
    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (event.key === 'Escape' && !wrIsComposing(event) && this.closeOnEscape()) {
          event.preventDefault();
          this.dismiss();
        }
      });
  }

  /** Take the drawer out of wherever it is drawn. Focus is the caller's. */
  private tearDown(): void {
    this.focusTrap?.destroy();
    this.focusTrap = null;
    this.overlayRef?.dispose();
    this.overlayRef = null;
    if (!this.dockView) return;

    this.stopDockKeys?.();
    this.stopDockKeys = null;
    if (!this.dockView.destroyed) this.dockView.destroy();
    this.dockView = null;
    for (const name of ['role', 'aria-labelledby', 'aria-label', 'tabindex']) this.host.removeAttribute(name);
    this.host.style.removeProperty('width');
  }

  private close(): void {
    if (!this.surface()) return;
    const restore = this.previouslyFocused;
    this.previouslyFocused = null;
    // Read before the teardown, which takes the focused element out of the page.
    const returnFocus = (this.overlayRef !== null && this.modal) || this.surfaceHasFocus() || focusIsLost();
    this.tearDown();
    if (returnFocus && restore && typeof restore.focus === 'function') {
      wrRestoreFocus(restore, this.focusMonitor);
    }
  }
}
