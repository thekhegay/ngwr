/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type FocusTrap, FocusMonitor } from '@angular/cdk/a11y';
import type { OverlayRef } from '@angular/cdk/overlay';
import {
  type ComponentRef,
  DestroyRef,
  type EffectRef,
  type Injector,
  type Signal,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';

import { ReplaySubject } from 'rxjs';

import { wrHoldOverlayClose } from 'ngwr/overlay';
import { wrRestoreFocus } from 'ngwr/utils';

import { drawerHasFocus, focusIsLost } from './drawer-focus';

/**
 * Handle returned by `WrDrawerManager.open()`.
 *
 * Wraps the underlying `OverlayRef` and tracks the close result. It is also
 * provided inside the drawer's own injector, so the projected content can
 * inject it and close itself — the counterpart to `[wrDrawerClose]` when the
 * close is programmatic (after a save succeeds, say) rather than a click.
 *
 * @example
 * ```ts
 * // Caller side.
 * const ref = drawers.open<ChatComponent, boolean>(ChatComponent, { position: 'right' });
 * const result = await ref.awaitClose(); // boolean | undefined
 * ```
 *
 * @example
 * ```ts
 * // Content side — the drawer closes itself.
 * @Component({...})
 * export class ChatComponent {
 *   private readonly ref = inject(WrDrawerRef);
 *
 *   send(): void {
 *     this.store.send(this.draft());
 *     this.ref.close(true);
 *   }
 * }
 * ```
 */
export class WrDrawerRef<C, R = unknown> {
  /**
   * Emits the close result once and completes.
   *
   * A `ReplaySubject`, not a plain `Subject`, so the result survives a late
   * subscriber: content can close itself before `open()` has even returned, and
   * `awaitClose()` may be called long after the dismissal — both would otherwise
   * see only `complete` and resolve `undefined`.
   */
  readonly closed = new ReplaySubject<R | undefined>(1);

  /** @internal */
  componentRef: ComponentRef<C> | null = null;

  /** @internal */
  focusTrap: FocusTrap | null = null;

  /** @internal */
  previouslyFocused: HTMLElement | null = null;

  /** @internal — `false` for a drawer opened with `hasBackdrop: false`. */
  modal = true;

  /** @internal The built-in dismiss button, which `keepOpenWhile()` disables. */
  closeButton: HTMLButtonElement | null = null;

  private watcher: EffectRef | null = null;

  private readonly unregisters: (() => void)[] = [];
  private readonly holds = signal<readonly (() => boolean)[]>([]);

  /**
   * @internal Whether a `keepOpenWhile()` source reads `true`. The one state
   * every dismissal reads: `dismiss()`, the dismiss button and `[wrDrawerClose]`.
   */
  readonly held = computed(() => this.holds().some(source => source()));

  private readonly focusMonitor: FocusMonitor | null;

  /**
   * @param _overlayRef the overlay the drawer is mounted in.
   * @param injector where the focus hand-back finds the CDK `FocusMonitor`, and
   *   what `keepOpenWhile()` runs its watcher in. `WrDrawerManager.open()` passes
   *   the root injector; a ref built without one cannot be held.
   */
  constructor(
    private readonly _overlayRef: OverlayRef,
    private readonly injector?: Injector
  ) {
    // Resolved now: the injector may be gone by the time the drawer closes.
    this.focusMonitor = injector?.get(FocusMonitor, null) ?? null;
  }

  /** The instantiated drawer component. */
  get componentInstance(): C {
    if (!this.componentRef) {
      throw new Error('WrDrawerRef: component not yet attached');
    }
    return this.componentRef.instance;
  }

  private isClosed = false;

  /** Close the drawer, optionally returning a result. */
  close(result?: R): void {
    if (this.isClosed) return;
    this.isClosed = true;
    this.watcher?.destroy();
    this.watcher = null;
    for (const unregister of this.unregisters.splice(0)) unregister();
    this.holds.set([]);
    this.closed.next(result);
    this.closed.complete();
    // Content that closes itself while constructing gets here with
    // `OverlayRef.attach()` still on the stack — `componentRef` is assigned
    // only once attach returns. Disposing mid-attach leaves the CDK writing to
    // a detached host, so let the current task finish first.
    if (!this.componentRef) {
      queueMicrotask(() => this.teardown());
      return;
    }
    this.teardown();
  }

  /**
   * @internal What the user's own dismissals call: Escape, the backdrop, the
   * dismiss button and `[wrDrawerClose]`. Does nothing while the drawer is held.
   */
  dismiss(result?: R): void {
    if (!untracked(this.held)) this.close(result);
  }

  private teardown(): void {
    this.focusTrap?.destroy();
    this.focusTrap = null;
    const restore = this.previouslyFocused;
    this.previouslyFocused = null;
    // A non-modal drawer sends focus back only from inside itself, or when it
    // has been lost: a reader already working on the page stays there. Read
    // before disposal, which takes the focused element out of the page.
    const returnFocus = this.modal || drawerHasFocus(this._overlayRef) || focusIsLost();
    this._overlayRef.dispose();
    // Drop the destroyed component so a retained ref doesn't pin its instance,
    // host element and view in memory.
    this.componentRef = null;
    // Restore focus after disposal so the trigger is reachable again.
    if (returnFocus && restore && typeof restore.focus === 'function') {
      wrRestoreFocus(restore, this.focusMonitor);
    }
  }

  /**
   * Keep the drawer open while `source` reads `true`: Escape, a backdrop click,
   * the dismiss button and every `[wrDrawerClose]` inside do nothing, so an
   * answer that arrives late still has a drawer to show its error in. The
   * dismiss button stays in place and is `disabled` meanwhile, and a
   * `[wrDrawerClose]` host is marked `aria-disabled`. All of them work again
   * once `source` reads `false`.
   *
   * Your own `close()` still closes a held drawer, and so does a navigation
   * under `closeOnNavigation`, which is unchanged. Each call adds a source, and
   * the drawer is held while any of them is `true`. It needs no injection
   * context, and a closed drawer ignores the call. In a template, `<wr-drawer>`
   * takes the `keepOpen` input instead.
   *
   * It returns a function that removes this source, for one that goes away
   * before the drawer does: a section behind an `@if` that would otherwise keep
   * holding with the value it had when it was destroyed. Called in an
   * injection context, a constructor or a field initialiser, the source is
   * also removed when that context is destroyed.
   *
   * @example
   * ```ts
   * export class EditContactPanel {
   *   private readonly ref = inject(WrDrawerRef);
   *   protected readonly saving = signal(false);
   *
   *   constructor() {
   *     this.ref.keepOpenWhile(this.saving);
   *   }
   * }
   * ```
   */
  keepOpenWhile(source: Signal<boolean>): () => void {
    if (this.isClosed) return () => undefined;
    if (!this.injector) {
      throw new Error('WrDrawerRef: keepOpenWhile() needs a ref opened by WrDrawerManager, which carries the injector');
    }
    const entry = (): boolean => source();
    this.holds.update(sources => [...sources, entry]);
    let unregister: (() => void) | null = null;
    const release = (): void => {
      this.holds.update(sources => sources.filter(held => held !== entry));
      if (!unregister) return;
      const off = unregister;
      unregister = null;
      this.unregisters.splice(this.unregisters.indexOf(off), 1);
      off();
    };
    try {
      unregister = inject(DestroyRef).onDestroy(release);
      this.unregisters.push(unregister);
    } catch {
      // Not in an injection context: the source stays until `release()` or `close()`.
    }
    // One watcher for the button, however many sources: it has no template to
    // bind `disabled` in. Null on the server and under `closable: false`.
    this.watcher ??= effect(
      () => {
        const held = this.held();
        const button = this.closeButton;
        if (button) wrHoldOverlayClose(button, button.parentElement, held);
      },
      { injector: this.injector }
    );
    return release;
  }

  /** Resolves with the close result when the drawer is dismissed. */
  awaitClose(): Promise<R | undefined> {
    return new Promise(resolve => {
      this.closed.subscribe({
        next: value => resolve(value),
        complete: () => resolve(undefined),
      });
    });
  }

  /** Underlying overlay ref — escape hatch for advanced cases. */
  get overlayRef(): OverlayRef {
    return this._overlayRef;
  }
}
