/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type FocusTrap, FocusMonitor, FocusTrapFactory, LiveAnnouncer } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import {
  type ComponentRef,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  ViewContainerRef,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import { useI18nText, wrReadI18nText } from 'ngwr/i18n';
import {
  WR_OVERLAY,
  WrOutsideClick,
  type WrOverlayAutoFocus,
  wrFocusOverlay,
  wrFollowDirection,
  wrMirrorOffsets,
} from 'ngwr/overlay';
import type { WrColor } from 'ngwr/theme';
import {
  wrIsComposing,
  wrToClassList,
  wrCheckStyles,
  type WrAction,
  type WrClassInput,
  wrKeyedActionOutcome,
  wrNoteFocusReturn,
  wrRestoreFocus,
} from 'ngwr/utils';

import { WrPopconfirmPanel } from './popconfirm-panel';
import {
  type WrPopconfirmAction,
  type WrPopconfirmError,
  type WrPopconfirmPosition,
  wrPopconfirmPositions,
} from './types';

/**
 * How close, in px, `withPush` may park the panel to the viewport edge — the
 * `--wr-space-sm` step, and the value `wr-popover` uses.
 */
const VIEWPORT_MARGIN = 8;

/**
 * Small "Are you sure?" panel anchored to its trigger. Fires `confirmed`
 * or `cancelled` and closes automatically. Built on CDK Overlay.
 *
 * @example
 * ```html
 * <wr-btn
 *   color="danger"
 *   [wrPopconfirm]="'Delete this item?'"
 *   confirmColor="danger"
 *   confirmText="Delete"
 *   (confirmed)="remove()"
 * >Delete</wr-btn>
 * ```
 *
 * @see https://ngwr.dev/reference/components/popconfirm
 */
let popconfirmUid = 0;

@Directive({
  selector: '[wrPopconfirm]',
  exportAs: 'wrPopconfirm',
  host: {
    // Marks the trigger the way `[wrPopover]` and `[wrDropdown]` mark theirs. The
    // question is normally BOUND (`[wrPopconfirm]="question"`), which leaves no
    // attribute in the DOM at all, so without this there is nothing to find a
    // trigger by once the panel is shut.
    class: 'wr-popconfirm-trigger',
    '[class.wr-popconfirm-trigger--disabled]': 'disabled()',
    '(click)': 'toggle($event)',
    '(keydown)': 'onTriggerKeydown($event)',
    '[attr.aria-haspopup]': 'disabled() ? null : "dialog"',
    '[attr.aria-expanded]': 'disabled() ? null : isOpen()',
    // Names the dialog this trigger opened, as every other overlay trigger in the
    // catalog does. `aria-haspopup="dialog"` promises a dialog and `aria-expanded`
    // says it is showing; without the id, which one is left to guess.
    '[attr.aria-controls]': 'isOpen() ? panelId : null',
  },
})
export class WrPopconfirm {
  /** Confirmation message. */
  readonly message = input.required<string>({ alias: 'wrPopconfirm' });

  /**
   * Anchor side and alignment, the twelve placements `wr-popover` takes; the
   * panel flips to another side when this one has no room.
   * @default 'top'
   */
  readonly position = input<WrPopconfirmPosition>('top');

  /** Label for the confirm button. @default 'Confirm' */
  /** Confirm button text. Falls back to `popconfirm.confirm`. */
  readonly confirmText = input<string | null>(null);

  /** Label for the cancel button. @default 'Cancel' */
  /** Cancel button text. Falls back to `popconfirm.cancel`. */
  readonly cancelText = input<string | null>(null);

  /**
   * Accessible name of the confirmation dialog. `role="dialog"` with no name
   * announces as a bare "dialog". Falls back to `popconfirm.label`.
   */
  readonly ariaLabel = input<string | null>(null);

  // The catalog has carried these translated for as long as the component has
  // existed; the labels were hard-coded English defaults, so a localized app got
  // English buttons with the right strings sitting one file away.
  private readonly resolvedConfirm = useI18nText(this.confirmText, 'popconfirm.confirm', 'Confirm');
  private readonly resolvedCancel = useI18nText(this.cancelText, 'popconfirm.cancel', 'Cancel');
  private readonly resolvedAriaLabel = useI18nText(this.ariaLabel, 'popconfirm.label', 'Confirm action');

  /** Color of the confirm button. @default 'primary' */
  readonly confirmColor = input<WrColor>('primary');

  /**
   * Extra CSS classes for the confirmation bubble's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   */
  readonly panelClass = input<WrClassInput>(null);

  /**
   * Where focus goes when the panel opens. `'dialog'` puts it on the panel
   * itself, with no ring, so Tab reaches Cancel and no button is lit;
   * `'first-tabbable'` puts it on Cancel; `false` leaves it on the trigger,
   * and Tab from there walks into the panel. Closing hands focus back to the
   * trigger in every mode.
   *
   * Prefixed because the directive sits on your own element, where an
   * `autoFocus` attribute would also be the native `autofocus`.
   * @default 'dialog'
   */
  readonly autoFocus = input<WrOverlayAutoFocus>('dialog', { alias: 'wrPopconfirmAutoFocus' });

  /**
   * Turns the question off: a click on the host opens nothing and is left to
   * propagate, `open()` does nothing, and an open panel closes without
   * `cancelled`. The host publishes no popup ARIA meanwhile and carries
   * `wr-popconfirm-trigger--disabled`.
   *
   * The host's own `disabled` stays yours: the directive never sets it, so the
   * button still takes its own `(click)` — the way to skip the question when
   * there is nothing to confirm.
   *
   * @default false
   */
  readonly disabled = input(false, { alias: 'wrPopconfirmDisabled', transform: coerceBooleanProperty });

  /**
   * The work Confirm starts, for a panel that waits for the answer. While it
   * runs, Confirm shows its loading state and Cancel, Escape, an outside click,
   * Tab and the trigger do nothing. When it succeeds, `confirmed` fires and the
   * panel closes; when it fails, the panel stays open for another try.
   *
   * Takes a `wrAction()`, which succeeds when its `status()` ends as
   * `'success'` and keeps the failure in its `error()`, or a function that
   * returns a promise, which fails by rejecting. Pass the `wrAction()` itself,
   * never `() => action.run()`: `run()` never rejects.
   *
   * A list with a popconfirm per row takes a `wrKeyedAction()` and the row's
   * key in `confirmKey`. The panel runs the action for that key and reads that
   * run's own outcome, so a failure in another row changes nothing here.
   *
   * `confirmError` is the text the panel shows after a failure.
   *
   * Your own `close()`, `wrPopconfirmDisabled` and the trigger leaving the page
   * still close a waiting panel, and the late answer then fires nothing.
   * `null` keeps the plain behaviour: `confirmed` fires and the panel closes at once.
   *
   * @example
   * ```ts
   * readonly remove = wrAction(() => this.api.remove(this.id()));
   * ```
   * ```html
   * <wr-btn wrPopconfirm="Delete this file?" [confirmAction]="remove" (confirmed)="back()">Delete</wr-btn>
   * ```
   *
   * @default null
   */
  readonly confirmAction = input<WrPopconfirmAction | null>(null);

  /**
   * The key Confirm runs a `wrKeyedAction()` for: the row's id in a list.
   * Read when Confirm is clicked. Has no effect on a `wrAction()` or a function.
   *
   * @example
   * ```ts
   * readonly remove = wrKeyedAction((id: string) => this.api.remove(id));
   * ```
   * ```html
   * <wr-btn wrPopconfirm="Delete this file?" [confirmAction]="remove" [confirmKey]="file.id">Delete</wr-btn>
   * ```
   *
   * @default undefined
   */
  readonly confirmKey = input<unknown>(undefined);

  /**
   * The text the panel shows when `confirmAction` fails: a string, or a
   * function that gets the error and returns the text. The error is the
   * rejection of a function, the `error()` of a `wrAction()`, or what the
   * run for `confirmKey` rejected with. The text is announced once, and goes
   * on the next try and when the panel closes. `null`, or a function that
   * returns nothing, shows no text: the panel stays open and Confirm stops
   * loading. The library ships no text of its own.
   *
   * @default null
   */
  readonly confirmError = input<WrPopconfirmError | null>(null);

  /**
   * Fires when the user clicks confirm. With `confirmAction`, fires once the
   * action has succeeded.
   */
  readonly confirmed = output<void>();

  /** Fires when the user clicks cancel or dismisses the overlay. */
  readonly cancelled = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly focusMonitor = inject(FocusMonitor);
  private readonly focusTraps = inject(FocusTrapFactory);
  private readonly announcer = inject(LiveAnnouncer);
  private readonly overlay = inject(WR_OVERLAY);
  private readonly dir = inject(Directionality, { optional: true });
  private readonly outsideClick = inject(WrOutsideClick);
  private readonly vcr = inject(ViewContainerRef);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);

  private readonly openState = signal(false);

  /** Whether the popconfirm is open. Read-only: `open()` and `close()` change it. */
  readonly isOpen = this.openState.asReadonly();

  private overlayRef: OverlayRef | null = null;
  private finder: FocusTrap | null = null;
  private panelRef: ComponentRef<WrPopconfirmPanel> | null = null;

  private readonly busyLabel = wrReadI18nText('spinner.label', 'Loading');

  /** Whether `confirmAction` is running, which holds every dismissal. */
  private pending = false;

  /** Bumped when the panel goes, so an answer that lands after it is dropped. */
  private flight = 0;

  /** What the last try failed with, while the panel that ran it is open and no new try has started. */
  private readonly failure = signal<{ readonly error: unknown } | null>(null);

  /** The failure whose text was announced, so a later change of the text is not read out again. */
  private announced: object | null = null;

  private readonly uid = ++popconfirmUid;

  /** @internal Public so the host binding can read it. */
  protected readonly panelId = `wr-popconfirm-${this.uid}`;

  private readonly messageId = `wr-popconfirm-message-${this.uid}`;

  private readonly errorId = `wr-popconfirm-error-${this.uid}`;

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('popconfirm');
    this.destroyRef.onDestroy(() => this.dispose());
    effect(() => {
      if (this.disabled()) this.close();
    });
    effect(() => {
      const failure = this.failure();
      const source = this.confirmError();
      const raw =
        failure === null || source === null ? null : typeof source === 'function' ? source(failure.error) : source;
      // An empty text is no text.
      const text = raw === '' ? null : (raw ?? null);
      untracked(() => this.showError(text, failure));
    });
  }

  /** @internal */
  protected toggle(event: MouseEvent): void {
    if (this.disabled()) return;
    event.stopPropagation();
    if (this.pending) return;
    if (this.overlayRef) {
      this.close();
    } else {
      this.open();
    }
  }

  /** Open the panel. Does nothing while the trigger is disabled. */
  open(): void {
    if (this.disabled() || this.overlayRef) return;

    // Read ONCE, here, and mirror this list rather than the input: the side is
    // chosen at open and a later `position` write moves nothing, so a follower
    // that re-read the signal would let a direction flip quietly adopt a
    // position the panel never opened with.
    //
    // The list is a fallback CHAIN, each link tagged with its own
    // `wr-popconfirm-overlay--<side>` class, so the panel flips when the side
    // asked for has no room and the arrow names the side it landed on. The
    // viewport margin is `wr-popover`'s, for the same reason: without it a pushed
    // panel parks its border on the glass.
    const positions = wrPopconfirmPositions(this.position());

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions(wrMirrorOffsets(positions, this.isRtl()))
      .withPush(true)
      .withViewportMargin(VIEWPORT_MARGIN);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.scrollStrategies.reposition(),
      panelClass: wrToClassList('wr-popconfirm-overlay', this.panelClass()),
    });

    // `isRtl()` above answered once, at `create()`, and so did the CDK's own
    // capture of the direction — neither is revisited if the app flips while the
    // question is still on screen. Both halves have to move: the `dir` on the
    // host, so `start` / `end` resolve to the other edge, and the mirrored list,
    // because `offsetX` is added to the final PHYSICAL x. Leave the list behind
    // and the 8px gap on `left` / `right` becomes an 8px overlap over the very
    // control the panel is asking about.
    wrFollowDirection(this.overlayRef, this.dir, this.injector, direction =>
      positionStrategy.withPositions(wrMirrorOffsets(positions, direction === 'rtl'))
    );

    // Non-modal by choice, like `wr-popover`: an outside click or Escape closes it,
    // so trapping focus would only make it harder to leave. It still needs a role, a
    // name and the question read out as its description.
    const pane = this.overlayRef.overlayElement;
    pane.id = this.panelId;
    pane.setAttribute('role', 'dialog');
    pane.setAttribute('aria-modal', 'false');
    pane.setAttribute('aria-label', this.resolvedAriaLabel());
    pane.setAttribute('aria-describedby', this.messageId);
    pane.tabIndex = -1;

    const portal = new ComponentPortal(WrPopconfirmPanel, this.vcr);
    const ref = this.overlayRef.attach(portal);
    this.panelRef = ref;
    ref.setInput('message', this.message());
    ref.setInput('messageId', this.messageId);
    ref.setInput('errorId', this.errorId);
    ref.setInput('confirmText', this.resolvedConfirm());
    ref.setInput('cancelText', this.resolvedCancel());
    ref.setInput('confirmColor', this.confirmColor());
    ref.changeDetectorRef.detectChanges();
    // Focus has to be able to enter the panel: the overlay container sits at the
    // end of `<body>`, so Tab from the trigger went to the next thing on the PAGE
    // and the only way to confirm was unreachable. It enters on open as
    // `wrPopconfirmAutoFocus` says, and never onto a button unasked: the panel itself by
    // default, Cancel under `'first-tabbable'` (the action being confirmed is
    // usually the destructive one). Under `false` Tab on the trigger walks in,
    // see `onTriggerKeydown`.
    //
    // `deferAnchors`: the trap is only the finder `wrFocusOverlay` asks for. No
    // anchors go into the page and nothing is trapped.
    this.finder = this.focusTraps.create(pane, true);
    wrFocusOverlay(pane, this.finder, this.autoFocus(), this.injector);
    // And it has to LEAVE with the panel: Tab past Confirm went on to the end of
    // `<body>` and Shift+Tab before Cancel to the foot of the page, each with the
    // question still on screen and `aria-expanded` still true. See `onPaneKeydown`.
    pane.addEventListener('keydown', this.onPaneKeydown);
    pane.addEventListener('focusout', this.onPaneFocusOut);
    this.openState.set(true);

    ref.instance.confirmed.subscribe(() => this.confirm());
    ref.instance.cancelled.subscribe(() => this.dismiss());

    this.outsideClick
      .outsidePointerEvents(this.overlayRef)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.host.nativeElement.contains(event.target as Node)) return;
        this.dismiss();
      });

    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (event.key === 'Escape' && !wrIsComposing(event)) {
          event.preventDefault();
          this.dismiss();
        }
      });
  }

  /** Close the panel without an answer. Closes a panel that waits for `confirmAction` too. */
  close(): void {
    this.dispose();
  }

  private confirm(): void {
    if (this.pending) return;
    const action = untracked(this.confirmAction);
    if (!action) {
      this.confirmed.emit();
      this.close();
      return;
    }
    const mine = ++this.flight;
    this.failure.set(null);
    this.setPending(true);
    // `aria-busy` on a focused button is not read out when it changes.
    void this.announcer.announce(untracked(this.busyLabel), 'polite');
    void this.run(action).then(failure => {
      if (mine !== this.flight) return;
      this.setPending(false);
      if (failure) {
        this.failure.set(failure);
        return;
      }
      this.confirmed.emit();
      this.close();
    });
  }

  /** Runs the action and answers `null` when it succeeded, or what it failed with. Never rejects. */
  private run(action: WrPopconfirmAction): Promise<{ readonly error: unknown } | null> {
    if (typeof action === 'function') {
      return new Promise(resolve => resolve(action())).then(
        () => null,
        (error: unknown) => ({ error })
      );
    }
    if ('status' in action) {
      return action
        .run()
        .then(() =>
          untracked(action.status) === 'success'
            ? null
            : { error: untracked(() => (action as Partial<Pick<WrAction, 'error'>>).error?.()) }
        );
    }
    // A keyed action keeps one `error` for every key, so the run's own outcome is read.
    const flight = action.run(untracked(this.confirmKey));
    return flight.then(() => {
      const outcome = wrKeyedActionOutcome(flight);
      if (outcome) return outcome.failed ? { error: outcome.error } : null;
      // A wrapper returned its own promise: the action's last error is all that is left to read.
      const error = untracked(action.error);
      return error === undefined ? null : { error };
    });
  }

  /** Puts the failure text in the panel, or takes it out, and reads a new failure's text out once. */
  private showError(text: string | null, failure: object | null): void {
    const panel = this.panelRef;
    if (!panel || !this.overlayRef) return;
    panel.setInput('error', text);
    this.overlayRef.overlayElement.setAttribute(
      'aria-describedby',
      text ? `${this.messageId} ${this.errorId}` : this.messageId
    );
    // The panel grew or shrank by a line, and one above its trigger has to move with it.
    panel.changeDetectorRef.detectChanges();
    this.overlayRef.updatePosition();
    if (!text || failure === this.announced) return;
    this.announced = failure;
    void this.announcer.announce(text, 'assertive');
  }

  private setPending(pending: boolean): void {
    this.pending = pending;
    this.panelRef?.setInput('pending', pending);
  }

  private dismiss(): void {
    if (!this.overlayRef || this.pending) return;
    this.cancelled.emit();
    this.dispose();
  }

  private dispose(): void {
    if (!this.overlayRef) return;
    // Focus lives inside the panel while it is open, and removing the panel would
    // drop it to `<body>` — hand it back to the trigger instead, as `wr-dropdown`
    // does on Escape. Only when focus is still IN there: if the user has already
    // clicked elsewhere, taking it back would be stealing.
    const pane = this.overlayRef.overlayElement;
    const returnFocus = pane.contains(document.activeElement);
    // Before the dispose: Chromium fires `focusout` for a focused node as it is
    // removed, and the pane is about to be.
    pane.removeEventListener('keydown', this.onPaneKeydown);
    pane.removeEventListener('focusout', this.onPaneFocusOut);
    this.finder?.destroy();
    this.finder = null;
    this.overlayRef.dispose();
    this.overlayRef = null;
    this.panelRef = null;
    this.flight++;
    this.pending = false;
    this.failure.set(null);
    this.announced = null;
    this.openState.set(false);
    if (returnFocus) wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
    else wrNoteFocusReturn(this.host.nativeElement);
  }

  /**
   * Tab off either end of the panel dismisses it and takes focus back to the
   * trigger — `wr-popover`'s disclosure behaviour, for a non-modal panel whose
   * DOM sits nowhere near its trigger. Leaving is a dismissal, so `cancelled`
   * fires, as it does for Escape and an outside click.
   *
   * Forward, the trigger is focused WITHOUT `preventDefault`, so the browser's
   * own Tab runs on from there and lands on whatever follows the trigger, where a
   * panel rendered in place would have let it go. Backward, the trigger itself is
   * the destination, so the default is stopped. The panel holds two stops, Cancel
   * and Confirm, in that order.
   */
  private readonly onPaneKeydown = (event: KeyboardEvent): void => {
    const pane = this.overlayRef?.overlayElement;
    if (!pane || event.key !== 'Tab' || event.defaultPrevented) return;
    // Held: leaving is a dismissal, and there is none. Confirm is the one stop left.
    if (this.pending) {
      event.preventDefault();
      return;
    }
    const stops = [...pane.querySelectorAll<HTMLElement>('.wr-popconfirm__action')];
    const active = document.activeElement;
    if (event.shiftKey) {
      if (active !== pane && active !== stops[0]) return;
      event.preventDefault();
    } else if (active !== stops.at(-1)) {
      return;
    }
    wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
    this.dismiss();
  };

  /**
   * Tab on the trigger while the panel is open walks into it, as it would into a
   * panel rendered beside the trigger. The way in when focus did not move on
   * open (`wrPopconfirmAutoFocus` is `false`).
   *
   * @internal
   */
  protected onTriggerKeydown(event: KeyboardEvent): void {
    const pane = this.overlayRef?.overlayElement;
    if (!pane || event.key !== 'Tab' || event.shiftKey || event.defaultPrevented) return;
    if (event.target !== this.host.nativeElement) return;
    event.preventDefault();
    (pane.querySelector<HTMLElement>('.wr-popconfirm__action') ?? pane).focus();
  }

  /**
   * Focus that leaves the panel by any other road (a click on something
   * focusable elsewhere) dismisses it too, and is left where it went. A `null`
   * destination is the window losing focus or a focused node being removed,
   * neither of which is leaving.
   */
  private readonly onPaneFocusOut = (event: FocusEvent): void => {
    const next = event.relatedTarget as Node | null;
    if (!next || this.holdsFocus(next)) return;
    this.dismiss();
  };

  /**
   * Whether focus on `node` still belongs to this panel: inside the pane, on the
   * trigger (a press there is about to toggle it), or in an overlay opened AFTER
   * this one — the stacking `wr-popover` and `WrOutsideClick` honour, so a
   * second panel raised by `open()` does not dismiss the first by taking focus.
   */
  private holdsFocus(node: Node): boolean {
    const ref = this.overlayRef;
    if (!ref) return false;
    if (ref.overlayElement.contains(node) || this.host.nativeElement.contains(node)) return true;
    const box = ref.hostElement;
    return (
      (box.parentElement?.contains(node) ?? false) &&
      // eslint-disable-next-line no-bitwise -- compareDocumentPosition answers with a bitmask
      (box.compareDocumentPosition(node) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
    );
  }

  /**
   * Whether the app reads right-to-left.
   *
   * Optional inject: `Directionality` is root-provided, so this is never null in
   * an app — but a bare `TestBed` that provides nothing should still get a
   * component that works, and defaulting to LTR is the honest fallback.
   */
  private isRtl(): boolean {
    return this.dir?.value === 'rtl';
  }
}
