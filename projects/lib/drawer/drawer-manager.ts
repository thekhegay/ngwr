/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ConfigurableFocusTrapFactory, FocusTrapFactory } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { ComponentPortal, type ComponentType } from '@angular/cdk/portal';
import { Location, isPlatformBrowser } from '@angular/common';
import { EnvironmentInjector, Injector, PLATFORM_ID, Service, afterEveryRender, inject } from '@angular/core';

import { WrI18n } from 'ngwr/i18n';
import {
  WR_OVERLAY,
  WrOverlayOrder,
  WrScrollBlock,
  wrAppendOverlayClose,
  wrFocusOverlay,
  wrFollowDirection,
} from 'ngwr/overlay';
import { wrIsComposing, wrSetAttribute, wrToClassList, wrWatchNavigation } from 'ngwr/utils';

import { drawerHasFocus, focusIsLost } from './drawer-focus';
import { WrDrawerRef } from './drawer-ref';
import { WR_DRAWER_DATA, WR_DRAWER_REF } from './tokens';
import type { WrDrawerOptions, WrDrawerPosition } from './types';

const DEFAULT_POSITION: WrDrawerPosition = 'right';
const DEFAULT_WIDTH = '20rem';
const DEFAULT_HEIGHT = '16rem';
const BACKDROP_CLASS = 'wr-drawer-backdrop';

/**
 * Opens drawer components in an isolated NGWR overlay — the programmatic
 * counterpart to `<wr-drawer [(open)]="…">`.
 *
 * Use the component when the drawer is part of a template and its open state
 * is a signal you already own; use this service when the caller doesn't own
 * the markup (opening a chat panel from a toolbar action, from an effect, from
 * a route guard) or when you need the close result.
 *
 * Uses `WR_OVERLAY`, so drawers render into NGWR's own overlay container
 * and never collide with other CDK consumers (Material, NG-ZORRO, etc.).
 *
 * @example
 * ```ts
 * const drawers = inject(WrDrawerManager);
 *
 * const ref = drawers.open(ChatComponent, {
 *   data: { threadId },
 *   position: 'right',
 *   width: '28rem',
 * });
 *
 * await ref.awaitClose();
 * ```
 *
 * @see https://ngwr.dev/reference/components/drawer
 */
@Service()
export class WrDrawerManager {
  private readonly overlay = inject(WR_OVERLAY);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly scrollBlock = inject(WrScrollBlock);
  private readonly parentInjector = inject(EnvironmentInjector);
  private readonly focusTrapFactory = inject(ConfigurableFocusTrapFactory);
  private readonly plainFocusTrapFactory = inject(FocusTrapFactory);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly i18n = inject(WrI18n);
  private readonly location = inject(Location);
  private readonly order = inject(WrOverlayOrder);
  /**
   * The application's reading direction — the instance the CDK itself read when
   * it stamped the overlay. A root service has no node injector above it, so a
   * plain `inject()` here already resolves the environment one; `<wr-drawer>`,
   * which does, spells that out and says why. The two halves of one component
   * must not answer differently about the same panel.
   */
  private readonly dir = inject(Directionality, { optional: true });

  open<C, R = unknown, D = unknown>(component: ComponentType<C>, options: WrDrawerOptions<D> = {}): WrDrawerRef<C, R> {
    const position = options.position ?? DEFAULT_POSITION;
    const isHorizontal = position === 'left' || position === 'right';

    // The content component is attached straight into the overlay pane, so the
    // panel styles land on the pane rather than on an inner wrapper.
    const panelClasses = wrToClassList(
      'wr-drawer-overlay',
      `wr-drawer-overlay--${position}`,
      'wr-drawer__panel',
      `wr-drawer__panel--${position}`,
      options.rounded && 'wr-drawer__panel--rounded',
      options.safeArea && 'wr-drawer__panel--safe-area',
      options.panelClass
    );

    const positionStrategy = this.overlay
      .position()
      .global()
      [position === 'left' ? 'left' : position === 'right' ? 'right' : 'centerHorizontally']();

    if (position === 'top') positionStrategy.top();
    else if (position === 'bottom') positionStrategy.bottom();
    else positionStrategy.centerVertically();

    const cap = options.maxHeight ?? null;
    // No backdrop means NON-MODAL, the same rule as `<wr-drawer>`: no trap, no
    // `aria-modal`, no scroll block, and Escape only from inside the panel —
    // or from `<body>`, where a click on the panel's own text leaves focus.
    const modal = options.hasBackdrop !== false;
    // Assigned on the next statement; the predicate only runs from a keydown.
    let ref: OverlayRef | null = null;

    const overlayRef: OverlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: modal ? this.scrollBlock.strategy() : this.scrollStrategies.noop(),
      eventPredicate: modal ? undefined : () => drawerHasFocus(ref) || focusIsLost(),
      hasBackdrop: modal,
      backdropClass: BACKDROP_CLASS,
      panelClass: panelClasses,
      width: isHorizontal ? (options.width ?? DEFAULT_WIDTH) : '100vw',
      height: isHorizontal ? undefined : (options.height ?? DEFAULT_HEIGHT),
      maxHeight: isHorizontal ? undefined : (cap ?? undefined),
    });
    ref = overlayRef;

    // Same pair, same reason as `<wr-drawer>`: `position` is physical, the CDK
    // writes `dir` on the flex host that `justify-content` places the panel in,
    // so the attribute alone would slide a `left` drawer to the right and
    // re-applying the strategy is what cancels it. The follower ends on the
    // ref's own `detachments()`, which every dismissal goes through, and each
    // `open()` creates a fresh ref of its own.
    wrFollowDirection(overlayRef, this.dir, this.parentInjector);

    const drawerRef = new WrDrawerRef<C, R>(overlayRef, this.parentInjector);
    drawerRef.modal = modal;

    if (this.isBrowser) {
      const active = document.activeElement;
      drawerRef.previouslyFocused = active instanceof HTMLElement ? active : null;
    }

    const injector = Injector.create({
      parent: this.parentInjector,
      providers: [
        { provide: WR_DRAWER_DATA, useValue: options.data },
        { provide: WR_DRAWER_REF, useValue: drawerRef },
        // Provided as its own token as well, so drawer content can reach for
        // the familiar `inject(WrDrawerRef)` and close itself.
        { provide: WrDrawerRef, useValue: drawerRef },
      ],
    });

    const portal = new ComponentPortal(component, null, injector);
    drawerRef.componentRef = overlayRef.attach(portal);
    overlayRef.detachments().subscribe(this.order.add(overlayRef.hostElement, options.toasts));

    // Wired BEFORE the panel is decorated, and the order is the fix: everything
    // below attaches attributes, a ✕ and a focus trap to an overlay that is
    // already on screen, so anything that throws in there used to leave an
    // `aria-modal` panel with no dismissal path at all — no ✕, no backdrop
    // handler, no Escape — over the whole application, and no ref for the caller
    // to close it with. A drawer that fails to finish opening must still be one
    // the user can get rid of. Overlay subscriptions complete when the overlay is
    // disposed, so no explicit teardown is required.
    if (options.closeOnBackdropClick !== false) {
      overlayRef.backdropClick().subscribe(() => drawerRef.dismiss());
    }
    if (options.closeOnEscape !== false) {
      overlayRef.keydownEvents().subscribe(event => {
        if (event.key === 'Escape' && !wrIsComposing(event)) {
          event.preventDefault();
          drawerRef.dismiss();
        }
      });
    }
    const onNavigation = options.closeOnNavigation ?? true;
    if (onNavigation !== false) {
      this.watchNavigation(overlayRef, drawerRef, onNavigation);
    }

    if (this.isBrowser) {
      const host = overlayRef.overlayElement;
      host.setAttribute('role', 'dialog');
      if (modal) host.setAttribute('aria-modal', 'true');
      // Built-in dismiss, same contract as WrDialog's `closable`.
      if (options.closable !== false) {
        host.classList.add('wr-drawer__panel--closable');
        const label = options.closeLabel ?? this.closeLabel();
        drawerRef.closeButton = wrAppendOverlayClose(host, 'wr-drawer__close', label, () => drawerRef.dismiss());
      }
      // Wire aria-labelledby to wrDrawerTitle's auto-id once content is in DOM.
      // Has to wait for a render, not a microtask: attaching the portal only
      // schedules change detection, so under zoneless CD a microtask runs while
      // the content is still an empty view and the title id doesn't exist yet.
      //
      // And after EVERY render, not just the next one: the title belongs to the
      // caller's component, so an `@if` or a late-arriving heading can replace
      // or remove the element the attribute names. A reference to a node that is
      // no longer there is not a name — the dialog announces as unnamed — so a
      // missing title clears the attribute rather than leaving it dangling.
      const labelSync = afterEveryRender(
        () => {
          const titleEl = host.querySelector<HTMLElement>('[wrDrawerTitle], [wr-drawer-title]');
          wrSetAttribute(host, 'aria-labelledby', titleEl?.id);
          wrSetAttribute(host, 'aria-label', titleEl ? null : options.ariaLabel);
        },
        { injector: this.parentInjector }
      );
      // The hook is bound to the root injector, so it outlives the drawer unless
      // it is torn down with it. `detachments()` fires on dispose, which is the
      // one path every dismissal goes through.
      overlayRef.detachments().subscribe(() => labelSync.destroy());
      // Trap focus inside the drawer and move initial focus in. A non-modal
      // drawer only gets the second half: a trap with no anchors and no inert
      // strategy moves focus in and leaves Tab free to walk out to the page.
      const trap = modal ? this.focusTrapFactory.create(host) : this.plainFocusTrapFactory.create(host, true);
      drawerRef.focusTrap = trap;
      wrFocusOverlay(host, trap, options.autoFocus ?? 'dialog', this.parentInjector);
    }

    return drawerRef;
  }

  /**
   * Tie the drawer's lifetime to the URL it was opened on — the same treatment
   * `WrDialog` gets, and for the same reason.
   *
   * Nothing else does. The overlay belongs to a root service and is dismissed
   * only by the backdrop, Escape, the appended × or an explicit `close()`, so
   * navigating away left the panel, its backdrop, its focus trap and the
   * page-wide scroll block sitting over a page the user never opened them on.
   *
   * `onUrlChange`, not `Location.subscribe()` — which is what CDK's own
   * `disposeOnNavigation` uses: `subscribe` fires on popstate alone, so an in-app
   * `router.navigate()` left the drawer standing. And `drawerRef.close()` rather
   * than disposing the overlay behind the ref's back, which would never emit
   * `closed`, never destroy the focus trap, and leave `awaitClose()` pending.
   */
  private watchNavigation<C, R>(overlayRef: OverlayRef, drawerRef: WrDrawerRef<C, R>, mode: true | 'path'): void {
    const stopWatching = wrWatchNavigation(this.location, mode, () => drawerRef.close());
    // Unhooked a microtask late, because `Location` notifies its listeners with
    // a `forEach` and unregistering splices the array it is iterating: removing
    // ours synchronously from inside the notification would shift the next entry
    // into the slot forEach has already passed, and a SECOND stacked drawer
    // would be skipped and left behind.
    overlayRef.detachments().subscribe(() => queueMicrotask(stopWatching));
  }

  /**
   * The dismiss button's accessible name.
   *
   * Resolved per open, not stored as a plain string at injection: this is a root
   * service, so a one-shot read — which is what `WrDialog` used to have, and moved
   * off for this reason — would run before an async catalog had loaded and then
   * freeze that answer for the life of the app. (`wrReadI18nText` hands back a signal
   * now, so it would no longer freeze; the name still has to be pushed onto the
   * button per open either way.) `WrDialog.closeLabel()` is the matching precedent,
   * not the counter-example.
   *
   * The miss check is the point. `t()` hands back the KEY when the catalog has
   * no entry, and `WrI18n` is root-provided with an empty catalog by default —
   * so an app that never configured i18n got a button announced as
   * "drawer.close, button". A name WAS present, which is exactly why the axe
   * gate could not see it.
   */
  private closeLabel(): string {
    return this.i18n.t('drawer.close', undefined, { fallback: '' }) || 'Close drawer';
  }
}
