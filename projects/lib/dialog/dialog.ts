/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import type { OverlayRef, OverlaySizeConfig, PositionStrategy } from '@angular/cdk/overlay';
import { ComponentPortal, type ComponentType } from '@angular/cdk/portal';
import { Location, isPlatformBrowser } from '@angular/common';
import {
  DestroyRef,
  EnvironmentInjector,
  Service,
  Injector,
  PLATFORM_ID,
  type WritableSignal,
  afterEveryRender,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { WR_BUTTON_SIZE } from 'ngwr/button';
import { wrReadI18nText } from 'ngwr/i18n';
import { WrMeta } from 'ngwr/meta';
import {
  WR_OVERLAY,
  WrOverlayOrder,
  WrScrollBlock,
  wrAppendOverlayClose,
  wrFocusOverlay,
  wrFollowDirection,
} from 'ngwr/overlay';
import { WrPlatform } from 'ngwr/platform';
import { wrIsComposing, wrSetAttribute, wrToClassList, wrWatchNavigation } from 'ngwr/utils';

import { WrDialogConfirm } from './confirm/dialog-confirm';
import type { WrDialogConfirmData } from './confirm/dialog-confirm-data';
import { WrDialogRef } from './dialog-ref';
import { WR_DIALOG_DATA, WR_DIALOG_DEFAULTS, WR_DIALOG_REF } from './tokens';
import type {
  WrDialogAlertOptions,
  WrDialogAutoFocus,
  WrDialogConfirmOptions,
  WrDialogOptions,
  WrDialogSize,
} from './types';

const DEFAULT_PANEL_CLASS = 'wr-dialog-panel';
const DEFAULT_BACKDROP_CLASS = 'wr-dialog-backdrop';
const SHEET_CLASS = 'wr-dialog-panel--sheet';
const FULLSCREEN_CLASS = 'wr-dialog-panel--fullscreen';

/** What the panel is under its `sheetAt` and `fullscreenAt` queries. */
type Shape = 'box' | 'sheet' | 'fullscreen';

/**
 * Opens dialog components in an isolated ngwr overlay.
 *
 * Uses `WR_OVERLAY`, so dialogs render into ngwr's own overlay container
 * and never collide with other CDK consumers (Material, NG-ZORRO, etc.).
 *
 * @example
 * ```ts
 * const dialog = inject(WrDialog);
 *
 * const ref = dialog.open(ConfirmComponent, {
 *   data: { message: 'Delete this item?' },
 *   width: '24rem',
 * });
 *
 * const ok = await ref.awaitClose();
 * if (ok) remove();
 * ```
 *
 * @see https://ngwr.dev/reference/components/dialog
 */
@Service()
export class WrDialog {
  private readonly overlay = inject(WR_OVERLAY);
  private readonly scrollBlock = inject(WrScrollBlock);
  private readonly parentInjector = inject(EnvironmentInjector);
  private readonly focusTrapFactory = inject(ConfigurableFocusTrapFactory);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  private readonly closeText = wrReadI18nText('dialog.close', 'Close dialog');
  private readonly dir = inject(Directionality, { optional: true });
  // Resolvable wherever the CDK's own `Overlay` is — it injects the same thing
  // to implement `disposeOnNavigation`.
  private readonly location = inject(Location);
  private readonly destroyRef = inject(DestroyRef);
  private readonly defaults = inject(WR_DIALOG_DEFAULTS);
  private readonly order = inject(WrOverlayOrder);

  open<C, R = unknown, D = unknown>(component: ComponentType<C>, options: WrDialogOptions<D> = {}): WrDialogRef<C, R> {
    return this.mount(component, options, options.size ?? this.defaults.size);
  }

  private mount<C, R, D>(
    component: ComponentType<C>,
    options: WrDialogOptions<D>,
    size: WrDialogSize | undefined
  ): WrDialogRef<C, R> {
    const sheetAt = options.sheetAt === undefined ? this.defaults.sheetAt : options.sheetAt;
    const fullscreenAt = options.fullscreenAt === undefined ? this.defaults.fullscreenAt : options.fullscreenAt;
    const shape = this.shapeOf(sheetAt, fullscreenAt);
    const initial = shape ? untracked(shape) : 'box';
    const overlayRef: OverlayRef = this.overlay.create({
      positionStrategy: this.positionOf(initial),
      scrollStrategy: this.scrollBlock.strategy(),
      hasBackdrop: true,
      backdropClass: DEFAULT_BACKDROP_CLASS,
      panelClass: wrToClassList(
        DEFAULT_PANEL_CLASS,
        size ? `${DEFAULT_PANEL_CLASS}--${size}` : false,
        options.panelClass
      ),
      ...this.sizeOf(options, initial),
    });
    if (shape) this.followShape(overlayRef, shape, initial, options);

    // The CDK captures the direction as a string at create and never looks
    // again, so an app that flips while a dialog is up leaves the panel behind.
    // Nothing here derives from it — the box is centred and its x offset is
    // empty, so `apply()`'s RTL branch moves nothing — but the `dir` attribute
    // is what the dialog's own logical CSS and every ngwr control inside it
    // resolve `start` and `end` against, so it has to follow. No teardown kept:
    // the follower ends on the ref's own `detachments()`, which every dismissal
    // path goes through, and each `open()` creates a fresh ref of its own.
    wrFollowDirection(overlayRef, this.dir, this.parentInjector);

    const dialogRef = new WrDialogRef<C, R>(overlayRef, this.parentInjector);

    if (this.isBrowser) {
      const active = document.activeElement;
      dialogRef.previouslyFocused = active instanceof HTMLElement ? active : null;
    }

    const injector = Injector.create({
      parent: this.parentInjector,
      providers: [
        { provide: WR_DIALOG_DATA, useValue: options.data },
        { provide: WR_DIALOG_REF, useValue: dialogRef },
        // Provided as its own token as well, so dialog content can reach for
        // the familiar `inject(WrDialogRef)` and close itself.
        { provide: WrDialogRef, useValue: dialogRef },
        ...(size ? [{ provide: WR_BUTTON_SIZE, useValue: () => size }] : []),
      ],
    });

    const portal = new ComponentPortal(component, null, injector);
    dialogRef.componentRef = overlayRef.attach(portal);
    overlayRef.detachments().subscribe(this.order.add(overlayRef.hostElement, options.toasts));

    // Wired BEFORE the panel is decorated, and the order is the fix: everything
    // below attaches attributes, a ✕ and a focus trap to an overlay that is
    // already on screen, so anything that throws in there used to leave an
    // `aria-modal` panel with no dismissal path at all — no ✕, no backdrop
    // handler, no Escape — over the whole application, and no ref for the caller
    // to close it with. A dialog that fails to finish opening must still be one
    // the user can get rid of. Overlay subscriptions complete when the overlay is
    // disposed, so no explicit teardown is required.
    if (options.closeOnBackdropClick !== false) {
      overlayRef.backdropClick().subscribe(() => dialogRef.dismiss());
    }
    // Always subscribed: CDK hands a key to the topmost overlay with a subscriber,
    // so without one Escape reaches the overlay underneath.
    overlayRef.keydownEvents().subscribe(event => {
      if (event.key === 'Escape' && !wrIsComposing(event) && options.closeOnEscape !== false) {
        event.preventDefault();
        dialogRef.dismiss();
      }
    });
    const onNavigation = options.closeOnNavigation ?? true;
    if (onNavigation !== false) {
      this.watchNavigation(overlayRef, dialogRef, onNavigation);
    }

    if (this.isBrowser) {
      const host = overlayRef.overlayElement;
      const role = options.role ?? 'dialog';
      host.setAttribute('role', role);
      host.setAttribute('aria-modal', 'true');
      // Built-in dismiss. Appended after the content portal so it paints above
      // it, and marked on the panel so the title reserves the corner gutter.
      if (options.closable !== false) {
        host.classList.add('wr-dialog-panel--closable');
        const label = (): string => options.closeLabel ?? this.closeLabel();
        const close = wrAppendOverlayClose(host, 'wr-dialog__close', untracked(label), () => dialogRef.dismiss());
        dialogRef.closeButton = close;
        const follow = effect(() => close.setAttribute('aria-label', label()), { injector: this.parentInjector });
        overlayRef.detachments().subscribe(() => follow.destroy());
      }
      // Wire aria-labelledby to wrDialogTitle's auto-id once content is in DOM.
      // Has to wait for a render, not a microtask: attaching the portal only
      // schedules change detection, so under zoneless CD a microtask runs while
      // the content is still an empty view and the title id doesn't exist yet.
      //
      // And after EVERY render, not just the next one: the title belongs to the
      // caller's component, so an `@if` or a late-arriving heading can replace
      // or remove the element the attribute names. A reference to a node that is
      // no longer there is not a name — the dialog announces as unnamed — so a
      // missing title clears the attribute rather than leaving it dangling.
      //
      // An `alertdialog` is described by its content the same way: the message
      // is the dialog, and it can be conditional too.
      const tabTitle = (options.tabTitle ?? this.defaults.tabTitle) ? this.nameTab(overlayRef) : null;
      const labelSync = afterEveryRender(
        () => {
          const titleEl = host.querySelector<HTMLElement>('[wrDialogTitle], [wr-dialog-title]');
          wrSetAttribute(host, 'aria-labelledby', titleEl?.id);
          wrSetAttribute(host, 'aria-label', titleEl ? null : options.ariaLabel);
          tabTitle?.set((titleEl?.textContent ?? '').replace(/\s+/g, ' ').trim());
          if (role !== 'alertdialog') return;
          const contentEl = host.querySelector<HTMLElement>('[wrDialogContent], [wr-dialog-content]');
          wrSetAttribute(host, 'aria-describedby', contentEl?.id);
        },
        { injector: this.parentInjector }
      );
      // The hook is bound to the root injector, so it outlives the dialog unless
      // it is torn down with it. `detachments()` fires on dispose, which is the
      // one path every dismissal goes through.
      overlayRef.detachments().subscribe(() => labelSync.destroy());
      // Trap focus inside the dialog and move initial focus in.
      const trap = this.focusTrapFactory.create(host);
      dialogRef.focusTrap = trap;
      wrFocusOverlay(host, trap, this.autoFocusOf(options), this.parentInjector);
    }

    return dialogRef;
  }

  /**
   * Ask a yes-or-no question and get the answer: `true` only when the user
   * pressed the confirm button. Escape, the backdrop, the cancel button, a
   * navigation and the application being torn down all resolve `false`. The
   * promise settles exactly once and never rejects, so the caller needs no
   * `catch` and no cleanup.
   *
   * The dialog is `role="alertdialog"`, named by `title` and described by
   * `message`, with no corner dismiss: the two buttons are the answers. Labels
   * fall back to the `common.ok` and `common.cancel` catalog keys. With
   * `autoFocus: 'first-tabbable'` and `confirmColor: 'danger'` initial focus is on
   * the cancel button, and on the confirm button otherwise; by default the panel
   * takes it. Focus returns to the opener on close, as it does
   * for `open()`.
   *
   * `intent` puts an icon before the title, and `danger` or `warning` color the
   * confirm button unless `confirmColor` is set, so a `danger` question also
   * starts on the cancel button.
   *
   * On the server nothing can answer, so it resolves `false` at once and opens
   * nothing.
   *
   * @example
   * ```ts
   * const ok = await dialog.confirm({
   *   title: 'Delete this item?',
   *   message: 'This cannot be undone.',
   *   confirmLabel: 'Delete',
   *   intent: 'danger',
   * });
   * if (ok) remove();
   * ```
   */
  async confirm(options: WrDialogConfirmOptions): Promise<boolean> {
    if (!this.isBrowser) return false;
    const { title, message, confirmLabel, cancelLabel, confirmColor, intent, ...rest } = options;
    return (await this.ask(rest, { title, message, confirmLabel, cancelLabel, confirmColor, intent })) === true;
  }

  /**
   * Show a message with one button and wait until the user has dismissed it.
   * The button, Escape, the backdrop, a navigation and the application being
   * torn down all resolve the promise, which settles exactly once with no
   * value and never rejects.
   *
   * The dialog is `confirm()`'s with one button: `role="alertdialog"` for every
   * intent, named by `title` and described by `message`, with no corner
   * dismiss. Under `autoFocus: 'first-tabbable'` the button takes the initial focus; its label falls back to the
   * `common.ok` catalog key. `intent` puts an icon before the title.
   *
   * On the server it resolves at once and opens nothing.
   *
   * @example
   * ```ts
   * await dialog.alert({
   *   title: 'Range too large',
   *   message: 'Pick at most 31 days to export.',
   *   okLabel: 'Close',
   *   intent: 'danger',
   * });
   * ```
   */
  async alert(options: WrDialogAlertOptions): Promise<void> {
    if (!this.isBrowser) return;
    const { title, message, okLabel, intent, ...rest } = options;
    await this.ask(rest, { title, message, confirmLabel: okLabel, intent, alert: true });
  }

  /** `null` for a dialog that names no query: constructing `WrPlatform` attaches listeners. */
  private shapeOf(sheetAt?: string | null, fullscreenAt?: string | null): (() => Shape) | null {
    if (!sheetAt && !fullscreenAt) return null;
    const platform = this.parentInjector.get(WrPlatform);
    const sheet = sheetAt ? platform.media(sheetAt) : null;
    const fullscreen = fullscreenAt ? platform.media(fullscreenAt) : null;
    return () => (fullscreen?.() ? 'fullscreen' : sheet?.() ? 'sheet' : 'box');
  }

  private positionOf(shape: Shape): PositionStrategy {
    const position = this.overlay.position().global().centerHorizontally();
    if (shape === 'sheet') return position.bottom('0');
    return shape === 'fullscreen' ? position.top('0') : position.centerVertically();
  }

  /**
   * A sheet and a full screen span the viewport, so the width options wait for the
   * centred box. The height of a full screen is the stylesheet's.
   */
  private sizeOf(options: WrDialogOptions, shape: Shape): OverlaySizeConfig {
    const { width, minWidth, maxWidth, height, maxHeight } = options;
    if (shape === 'box') return { width, minWidth, maxWidth, height, maxHeight };
    const spanned = { width: '100%', minWidth: undefined, maxWidth: '100%' };
    return shape === 'sheet'
      ? { ...spanned, height, maxHeight }
      : { ...spanned, height: undefined, maxHeight: undefined };
  }

  /** Move an open dialog between the centred box, the bottom sheet and the full screen. */
  private followShape(overlayRef: OverlayRef, shape: () => Shape, shown: Shape, options: WrDialogOptions): void {
    const panel = overlayRef.overlayElement;
    const mark = (next: Shape): void => {
      panel.classList.toggle(SHEET_CLASS, next === 'sheet');
      panel.classList.toggle(FULLSCREEN_CLASS, next === 'fullscreen');
    };
    mark(shown);
    const watcher = effect(
      () => {
        const next = shape();
        if (next === shown) return;
        shown = next;
        // The class swaps the enter animation, which would replay on a dialog already open.
        panel.style.animation = 'none';
        mark(next);
        // Size first: the strategy reads it to decide whether the pane is flush.
        overlayRef.updateSize(this.sizeOf(options, next));
        overlayRef.updatePositionStrategy(this.positionOf(next));
      },
      { injector: this.parentInjector }
    );
    overlayRef.detachments().subscribe(() => watcher.destroy());
  }

  private autoFocusOf(options: WrDialogOptions): WrDialogAutoFocus {
    return options.autoFocus ?? this.defaults.autoFocus ?? 'dialog';
  }

  private ask(options: WrDialogOptions, data: WrDialogConfirmData): Promise<boolean | undefined> {
    const focusInitial = this.autoFocusOf(options) === 'first-tabbable';
    // Through `mount`, so the app-wide `size` from `withDialog()` stays off a question.
    const ref = this.mount<WrDialogConfirm, boolean, WrDialogConfirmData>(
      WrDialogConfirm,
      { ...options, role: 'alertdialog', closable: false, data: { ...data, focusInitial } },
      options.size
    );
    // The root injector going away takes the overlay container with it and
    // completes nothing, which would leave this promise pending for good.
    const unhook = this.destroyRef.onDestroy(() => ref.close());
    ref.closed.subscribe({ complete: unhook });
    return ref.awaitClose();
  }

  /**
   * Tie the dialog's lifetime to the URL it was opened on.
   *
   * Nothing else does. The overlay belongs to a root service and is dismissed
   * only by the backdrop, Escape or an explicit `close()`, so pressing Back
   * swapped the routed view underneath and left the modal pane, its backdrop and
   * its focus trap sitting over a page the user never opened them on.
   *
   * `onUrlChange`, not `Location.subscribe()` — which is what CDK's own
   * `disposeOnNavigation` uses: `subscribe` fires on popstate alone, so an
   * in-app `router.navigate()` left the dialog standing. And `dialogRef.close()`
   * rather than disposing the overlay behind the ref's back, which would never
   * emit `closed`, never destroy the focus trap, and leave `awaitClose()`
   * pending forever.
   */
  private watchNavigation<C, R>(overlayRef: OverlayRef, dialogRef: WrDialogRef<C, R>, mode: true | 'path'): void {
    const stopWatching = wrWatchNavigation(this.location, mode, () => dialogRef.close());
    // Unhooked a microtask late, because `Location` notifies its listeners with
    // a `forEach` and unregistering splices the array it is iterating: removing
    // ours synchronously from inside the notification would shift the next entry
    // into the slot forEach has already passed, and a SECOND stacked dialog
    // would be skipped and left behind.
    overlayRef.detachments().subscribe(() => queueMicrotask(stopWatching));
  }

  /**
   * Put the dialog's title in front of the page title for as long as the
   * overlay is attached, and hand back where to write that title.
   *
   * A `titlePrefix` layer rather than a composed `title`: the page title stays
   * whatever the layers under it resolve to, so a page that retitles itself
   * under an open dialog is followed, and closing restores nothing, it only
   * removes the layer. Stacked dialogs each hold a layer and the top one wins.
   *
   * `WrMeta` is resolved here and not injected with the service: constructing
   * it applies its defaults to `<head>`, which an app that never asked for
   * `tabTitle` must not pay for.
   */
  private nameTab(overlayRef: OverlayRef): WritableSignal<string> {
    const heading = signal('');
    const layer = this.parentInjector.get(WrMeta).bind(() => (heading() ? { titlePrefix: heading() } : {}));
    overlayRef.detachments().subscribe(() => layer.pop());
    return heading;
  }

  /**
   * The dismiss button's accessible name, read reactively: an async catalog lands
   * after this root service is built, and a language can switch while the dialog
   * is open. A miss answers the English name, since `WrI18n` is root-provided
   * with an empty catalog by default and `t()` would hand back "dialog.close", a name
   * axe cannot fault and a screen reader reads out verbatim.
   */
  private closeLabel(): string {
    return this.closeText() || 'Close dialog';
  }
}
