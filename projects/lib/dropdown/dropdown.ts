/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { FocusMonitor } from '@angular/cdk/a11y';
import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  PendingTasks,
  ViewContainerRef,
  effect,
  inject,
  input,
  output,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';

import {
  WR_ANCHORED_FALLBACKS,
  WR_ANCHORED_POSITIONS,
  WR_OVERLAY,
  WrOutsideClick,
  wrFollowDirection,
} from 'ngwr/overlay';
import {
  WR_LIVE_LOCALE,
  wrToClassList,
  wrCheckStyles,
  wrGetFocusableElements,
  type WrClassInput,
  wrNoteFocusReturn,
  wrRestoreFocus,
} from 'ngwr/utils';

import {
  type WrDropdownLevel,
  wrDropdownItems,
  wrDropdownLevelOf,
  wrDropdownRegisterLevel,
  wrDropdownReleaseLevel,
} from './dropdown-chain';
import type { WrDropdownMenu } from './dropdown-menu';
import { type WrDropdownPosition, type WrDropdownTrigger, wrDropdownPositions } from './types';

/** Whether a placement puts the menu BESIDE its trigger, where the gap is inline padding. */
const isSidePlacement = (name: WrDropdownPosition): boolean => name.startsWith('left') || name.startsWith('right');

/**
 * Attach to any element to open a `<wr-dropdown-menu>` as a CDK overlay.
 *
 * @example
 * ```html
 * <button [wrDropdown]="menu" position="bottom-start" trigger="click">
 *   Actions
 * </button>
 *
 * <wr-dropdown-menu #menu>
 *   <wr-dropdown-item icon="copy" (click)="copy()">Copy</wr-dropdown-item>
 *   <wr-dropdown-item icon="trash" (click)="remove()">Delete</wr-dropdown-item>
 * </wr-dropdown-menu>
 * ```
 *
 * Activating an item closes the menu, submenus included, and focus that was in
 * the menu goes back to the trigger, as it does on Escape.
 *
 * A menu may hold controls instead of items, such as a search field over a list
 * of buttons. Tab or an arrow on the trigger then walks into them, and Tab past
 * the last one closes the menu.
 *
 * @see https://ngwr.dev/reference/components/dropdown
 */
let triggerUid = 0;

@Directive({
  selector: '[wrDropdown]',
  exportAs: 'wrDropdown',
  host: {
    class: 'wr-dropdown-trigger',
    '[class.wr-dropdown-trigger--disabled]': 'disabled()',
    '[attr.id]': 'triggerId',
    '[attr.aria-haspopup]': 'disabled() ? null : "menu"',
    '[attr.aria-expanded]': 'disabled() ? null : isOpen()',
    '[attr.aria-controls]': 'isOpen() ? menu().menuId() : null',
    '(click)': 'onClick($event)',
    '(keydown)': 'onKeydown($event)',
    '(mouseenter)': 'onMouseEnter()',
    '(mouseleave)': 'onMouseLeave($event)',
  },
})
export class WrDropdown {
  /** Menu to open. Pass a `<wr-dropdown-menu>` template reference. */
  readonly menu = input.required<WrDropdownMenu>({ alias: 'wrDropdown' });

  /**
   * How the menu opens. `manual` leaves the host alone, for one menu shared by
   * many anchors: a click handler records the row, then calls `open()`.
   *
   * @default 'click'
   * @example
   * ```html
   * <button #trigger="wrDropdown" [wrDropdown]="menu" trigger="manual" (click)="pick(row); trigger.open()">
   * ```
   */
  readonly trigger = input<WrDropdownTrigger>('click');

  /**
   * Where the menu anchors relative to the trigger: the twelve placements
   * `wr-popover` takes. A placement that does not fit flips to the opposite side
   * (a `left*` / `right*` menu may also drop below or above, and then stays
   * there until it closes), and the pane's
   * `wr-dropdown-overlay--<placement>` class names the side it actually took.
   * @default 'bottom-start'
   */
  readonly position = input<WrDropdownPosition>('bottom-start');

  /**
   * Draw a small arrow on the menu's edge, pointing at the trigger — the one
   * `wr-popover` and `wr-popconfirm` draw, from the same shared rule. It follows
   * the placement the menu actually took, so a flipped menu points the right
   * way, and it widens the gap to the trigger from 0.25rem to popover's 0.5rem
   * so the tip does not touch the control.
   *
   * Turn it off on a menu with no padding of its own (`--wr-dropdown-padding: 0`)
   * or one that clips its overflow: the square reaches about 3px inside the
   * menu's border, over the first row, and `overflow` cuts its tip off.
   * Read when the menu opens. @default true
   */
  readonly arrow = input(true, { transform: coerceBooleanProperty });

  /**
   * Turns the trigger off: no click, hover or key opens the menu, `open()` and
   * `toggle()` do nothing (a `manual` trigger included), and an open menu
   * closes. The host publishes no popup ARIA meanwhile and carries
   * `wr-dropdown-trigger--disabled`.
   *
   * The host's own `disabled` stays yours: the directive never sets it.
   *
   * @default false
   */
  readonly disabled = input(false, { alias: 'wrDropdownDisabled', transform: coerceBooleanProperty });

  /**
   * Focus the first item when a click, a key or `open()` opens the menu. Off,
   * focus stays on the trigger and ArrowDown / ArrowUp there walk into the menu
   * at its first / last item; a letter jumps to the item it starts. A pointer
   * hovering a `trigger="hover"` menu never moves focus.
   *
   * Prefixed because the directive sits on your own element, where an
   * `autoFocus` attribute would also be the native `autofocus`.
   *
   * @default false
   */
  readonly autoFocus = input(false, { alias: 'wrDropdownAutoFocus', transform: coerceBooleanProperty });

  /**
   * Extra CSS classes for the menu's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   */
  readonly panelClass = input<WrClassInput>(null);

  /** Fires after the menu opens. */
  readonly opened = output<void>();

  /** Fires after the menu closes. */
  readonly closed = output<void>();

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly focusMonitor = inject(FocusMonitor);
  private readonly pendingTasks = inject(PendingTasks);
  private readonly overlay = inject(WR_OVERLAY);
  /**
   * The reading direction the open menu has to keep up with.
   *
   * Optional inject: `Directionality` is root-provided, so this is never null in
   * an app — but a bare `TestBed` that provides nothing should still get a menu
   * that opens, with simply nothing ambient to follow.
   */
  private readonly dir = inject(Directionality, { optional: true });
  private readonly outsideClick = inject(WrOutsideClick);
  private readonly vcr = inject(ViewContainerRef);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly injector = inject(Injector);
  private readonly destroyRef = inject(DestroyRef);
  private readonly liveLocale = inject(WR_LIVE_LOCALE, { optional: true });

  private readonly openState = signal(false);

  /** Whether the menu is open. Read-only: `open()` and `close()` change it. */
  readonly isOpen = this.openState.asReadonly();

  /** The id used only when the consumer's element carries none of its own. */
  private readonly fallbackId = `wr-dropdown-trigger-${++triggerUid}`;

  /**
   * Id the menu names itself after. The trigger is the CONSUMER's own element, so
   * an `id` they already put there wins: overwriting it broke `<label for>`,
   * `document.getElementById` and any `aria-labelledby` aimed at that button from
   * elsewhere in their app. The generated one is only a fallback so the menu has
   * something to reference.
   *
   * A GETTER, read fresh by the host binding on every pass, rather than a field
   * resolved in the constructor. A static `id="…"` is on the element before a
   * directive is instantiated and so was already honoured; a BOUND `[id]` is
   * not — it lands with the rest of the template's bindings, which run before
   * host bindings but after construction, so the constructor read an empty
   * string, fell through to the fallback, and the host binding then wrote that
   * fallback over the value the template had just set. Everything bound was
   * lost — `[id]`, `[attr.id]` and an interpolated `id="dd-{{ n }}"` alike —
   * while the static form survived, which is the shape that makes it look like
   * a naming convention rather than a defect.
   *
   * `.id` rather than `getAttribute`: it is always a string, and an empty one is
   * no id at all, so it falls through to the fallback.
   */
  protected get triggerId(): string {
    return this.host.nativeElement.id || this.fallbackId;
  }

  private overlayRef: OverlayRef | null = null;

  /** The root menu's link to the submenus open below it. */
  private level: WrDropdownLevel | null = null;

  /** Whether an item's activation asked for the close under way. */
  private closedByItem = false;
  private choiceHadFocus = false;

  /** The open root menu's type-ahead, for a letter typed on the trigger. */
  private typeInMenu: ((event: KeyboardEvent) => void) | null = null;

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('dropdown');
    // The host view carrying `[wrDropdown]` can be destroyed while the menu is
    // open — a route change, or an `@if` around the trigger. The overlay lives
    // in the CDK container, not in that view, so nothing removes it unless we do.
    this.destroyRef.onDestroy(() => this.closeOverlay(false));

    effect(() => {
      if (this.isOpen()) {
        this.openOverlay();
      } else {
        this.closeOverlay();
      }
    });
    effect(() => {
      if (this.disabled()) this.openState.set(false);
    });
  }

  /** Open the menu. Does nothing while the trigger is disabled. */
  open(): void {
    if (this.disabled()) return;
    this.openState.set(true);
  }

  /** Close the menu. */
  close(): void {
    this.openState.set(false);
  }

  /** Toggle the menu. */
  toggle(): void {
    if (this.isOpen()) this.close();
    else this.open();
  }

  // Host listeners

  /** @internal */
  /**
   * Whether the pointer, rather than the keyboard, opened the current menu.
   *
   * A hover-opened menu must not take focus, even under `wrDropdownAutoFocus` — the APG
   * shows a menu on hover and leaves the caret where it was. The trigger MODE
   * cannot answer that on its own: a `trigger="hover"` menu is still openable
   * with Enter, and that open follows `wrDropdownAutoFocus`.
   */
  private openedByPointer = false;

  protected onClick(event: MouseEvent): void {
    if (this.disabled() || this.trigger() !== 'click') return;
    event.stopPropagation();
    this.openedByPointer = false;
    this.toggle();
  }

  /** @internal */
  protected onMouseEnter(): void {
    if (this.trigger() !== 'hover') return;
    // A POINTER opened this, so the menu must not take the keyboard with it —
    // see `openedByPointer`.
    this.openedByPointer = true;
    this.open();
  }

  /** @internal */
  protected onMouseLeave(event: MouseEvent): void {
    if (this.trigger() !== 'hover') return;
    const related = event.relatedTarget as Node | null;
    if (this.inMenus(related)) return;
    this.openState.set(false);
  }

  // Overlay management

  private openOverlay(): void {
    if (this.overlayRef) return;

    const requested = this.position();
    // A list of fresh objects, kept: the CDK reports the link it landed on by
    // handing that same object back, which is how the pane learns its placement.
    const positions = wrDropdownPositions(requested);

    // `withGrowAfterOpen`: past the first pass the CDK never gives the pane a box
    // larger than the last one it gave it. A menu measured with the wrong gap
    // (see the `positionChanges` handler below) is laid out once in a box sized
    // for the placement it is about to leave, and without this the pass that
    // corrects it inherits that box — a `right` menu with 70px below its trigger
    // moved above it into a 70px box and was squeezed all the same. The menu's
    // content does not change while it is open, so the box only ever grows back
    // to what the menu already needs.
    const connected = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions(positions)
      .withPush(true)
      .withGrowAfterOpen(true);

    this.overlayRef = this.overlay.create({
      positionStrategy: connected,
      scrollStrategy: this.scrollStrategies.reposition(),
      // The menu starts on the placement it asked for, which is what the CDK
      // measures it with — see `wrDropdownPositions` for why that class must
      // already be on the pane rather than arrive with the position.
      panelClass: wrToClassList(
        'wr-dropdown-overlay',
        `wr-dropdown-overlay--${requested}`,
        this.arrow() && 'wr-dropdown-overlay--arrow',
        this.panelClass()
      ),
    });

    // When the menu flips, the pane has to name the side it actually took: the
    // gap padding belongs on the edge facing the trigger and the arrow hangs off
    // that same edge, and both key off this class. The CDK emits synchronously
    // from inside its own `apply()`, so the swap lands in the same frame as the
    // move, and the next measurement (a scroll, a resize) sees the new gap.
    const ref = this.overlayRef;
    const pane = ref.overlayElement;
    // Index-aligned: `links[i]` is the object the CDK hands back for `chain[i]`.
    let chain = WR_ANCHORED_FALLBACKS[requested];
    let links = positions;
    connected.positionChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(({ connectionPair }) => {
      const landed = chain[links.indexOf(connectionPair)];
      if (!landed) return;
      for (const name of Object.keys(WR_ANCHORED_POSITIONS)) {
        pane.classList.toggle(`wr-dropdown-overlay--${name}`, name === landed);
      }

      // A `left` / `right` menu that fell below or above was tested for fit
      // with the WRONG gap. The CDK measures the pane once per pass, for every
      // link, with the class on it at the time — the side placement's, whose
      // gap is inline padding — so the block link was judged by a box one gap
      // shorter than the one the swap above has just given it, and a menu with
      // less room than that gap was squeezed instead of flipped. Measured in
      // Chromium at 375×700, `right` with 76px below the trigger: the menu shrank
      // from 74px to 68px and its last row ran through the bottom border.
      //
      // So the sides are dropped for as long as this menu stays open and the
      // pane is measured again, now carrying the block gap, against block links
      // only. Not re-admitted afterwards: measured with a block gap, a side link
      // looks one gap narrower than it renders, which is the same mistake the
      // other way round and a menu that would flap between the two. Deferred to
      // a microtask because this runs INSIDE the CDK's `apply()`, which records
      // the link it landed on after this returns — a nested pass would have that
      // record overwritten by the outer one. A microtask still lands before the
      // frame is painted.
      if (isSidePlacement(landed) || !chain.some(isSidePlacement)) return;
      const kept = chain.flatMap((name, i) => (isSidePlacement(name) ? [] : [i]));
      chain = kept.map(i => chain[i]);
      links = kept.map(i => links[i]);
      connected.withPositions(links);
      queueMicrotask(() => {
        if (this.overlayRef === ref) ref.updatePosition();
      });
    });

    // `create()` above froze the direction into the ref as a string, and nothing
    // in the CDK ever revisits it. This menu is where it shows first: the docs
    // site keeps its own LTR/RTL switch INSIDE a dropdown, so the flip is made
    // from within the one panel that has to answer it.
    //
    // No callback — `WR_ANCHORED_POSITIONS` anchors on `start` / `end` and
    // carries no `offsetX`, so letting the CDK re-resolve those against the new
    // direction is the whole job.
    wrFollowDirection(this.overlayRef, this.dir, this.injector);

    // Wire trigger id into menu so it can render aria-labelledby.
    this.menu().triggerId.set(this.triggerId);

    const portal = new TemplatePortal(this.menu().contentTpl(), this.vcr);
    this.overlayRef.attach(portal);

    const level: WrDropdownLevel = {
      pane,
      parent: null,
      child: null,
      close: () => this.close(),
      // A task, not a microtask: a browser runs microtasks between the listeners
      // of one real click, and the item's own `(click)` must still see an open
      // menu. Tracked, so `whenStable` in a test waits for the close.
      chosen: focusWasInside =>
        void this.pendingTasks.run(async () => {
          await new Promise(resolve => setTimeout(resolve));
          if (this.level !== level) return;
          this.closedByItem = true;
          this.choiceHadFocus = focusWasInside;
          this.close();
        }),
      pointerLeft: related => this.onMenusLeave(related),
    };
    this.level = level;
    this.typeInMenu = wrDropdownRegisterLevel(this.level, () => this.liveLocale?.());

    // Opening moves no focus unless `wrDropdownAutoFocus` asks: the trigger keeps it, and
    // the arrows typed there walk in through `handleMenuKeydown`. A POINTER
    // hovering a `trigger="hover"` menu never moves it, or merely sweeping the
    // cursor over the trigger yanks the caret out of whatever the user is typing.
    if (this.autoFocus() && !this.openedByPointer) queueMicrotask(() => this.focusItemAt(0));

    this.outsideClick
      .outsidePointerEvents(this.overlayRef)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.host.nativeElement.contains(event.target as Node)) return;
        this.openState.set(false);
      });

    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        this.handleMenuKeydown(event);
      });

    if (this.trigger() === 'hover') {
      this.overlayRef.overlayElement.addEventListener('mouseleave', this.onOverlayMouseLeave);
    }

    this.opened.emit();
  }

  /**
   * Tear the overlay down, and tell the host — unless the host is going away
   * with it.
   *
   * `notify: false` is the DESTROY path, and it is not a nicety. An `output()`
   * belongs to the view that declares it, so emitting from `onDestroy` is
   * refused: Angular logs `NG0953: Unexpected emit for destroyed OutputRef` and
   * the listener never runs. Measured — a `(closed)` handler on a dropdown whose
   * host view is removed while the menu is open fired zero times and left a
   * console error behind. There is nobody to notify at that point, because the
   * consumer's own view is being torn down in the same pass; `wr-popconfirm`
   * already disposes without emitting, and this brings the other two into line.
   *
   * The focus hand-back is skipped for the same reason — the host element is on
   * its way out of the document.
   */
  private closeOverlay(notify = true): void {
    if (!this.overlayRef) return;
    const byItem = this.closedByItem;
    this.closedByItem = false;
    const choiceHadFocus = this.choiceHadFocus;
    this.choiceHadFocus = false;
    if (this.trigger() === 'hover') {
      this.overlayRef.overlayElement.removeEventListener('mouseleave', this.onOverlayMouseLeave);
    }
    // Take the focus back before the pane goes, or it lands on `<body>` and the
    // next Tab starts from the top of the document. Only when focus is actually
    // inside the menu: closing a menu nobody was in must not steal the caret
    // from wherever the user has since moved.
    // Submenus count, and are read before they close: each hands focus to its
    // own item on the way out.
    // An item's handler may have removed the focused row, which drops focus to
    // `<body>` before this runs: that counts as inside, anywhere else it does not.
    const active = document.activeElement;
    const focusWasInside = this.inMenus(active) || (byItem && choiceHadFocus && (!active || active === document.body));
    if (this.level) {
      this.level.child?.close();
      wrDropdownReleaseLevel(this.level);
      this.level = null;
      this.typeInMenu = null;
    }
    this.overlayRef.dispose();
    this.overlayRef = null;
    if (notify) {
      if (focusWasInside) wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
      // A dialog opened from an item has the focus by now, and gives it back to
      // that item, which is gone: the trigger stands in for it. Only on an
      // item's close: any other one would overwrite a return it does not own.
      else if (byItem) wrNoteFocusReturn(this.host.nativeElement);
      this.closed.emit();
    }
  }

  // Keyboard handling

  /**
   * @internal Trigger keydown — ArrowDown/Up/Enter/Space open the menu. While
   * it is open the arrows reach `handleMenuKeydown` through the overlay, and a
   * letter goes to the menu's type-ahead.
   */
  protected onKeydown(event: KeyboardEvent): void {
    if (this.disabled()) return;
    if (this.isOpen()) {
      this.typeInMenu?.(event);
      return;
    }
    if (this.trigger() === 'manual') return;
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault();
      // Opened from the keyboard — including on a `hover` trigger, which stays
      // keyboard-operable — so `wrDropdownAutoFocus` applies.
      this.openedByPointer = false;
      this.open();
    }
  }

  private handleMenuKeydown(event: KeyboardEvent): void {
    // The one keyboard handler of the whole chain: a submenu pane does not
    // listen, so the dispatcher brings its keys here, and the pane they were
    // typed in is the one the arrows walk.
    const level = this.level && wrDropdownLevelOf(this.level, event.target);
    const submenu = level?.parent ? level : null;
    const items = this.getItems(level?.pane);
    if (items.length === 0 && !submenu && this.walkPanel(event)) return;
    if (items.length === 0 && event.key !== 'Escape' && event.key !== 'Tab') return;
    const current = document.activeElement as HTMLElement | null;
    const idx = current ? items.indexOf(current) : -1;

    // CDK's keyboard dispatcher feeds this overlay EVERY document keydown, not
    // just the ones typed into it — and a `trigger="hover"` menu is open with
    // the caret deliberately left wherever the user was (see `openedByPointer`).
    // So ownership is checked here rather than assumed: without it, ArrowDown /
    // ArrowUp / Home / End pressed in an unrelated field were `preventDefault`ed
    // and yanked focus into the menu. The trigger counts as ours — a hover menu
    // that the user has tabbed back to should still open to the keyboard.
    const typedIn = event.target;
    const ours = typedIn instanceof Node && (this.host.nativeElement.contains(typedIn) || level !== null);
    // Escape (and Tab) still close from anywhere — routing to the topmost
    // overlay regardless of focus is the dispatcher's whole job. Escape just
    // must not drag the caret onto the trigger from a field the user is in.
    if (!ours && event.key !== 'Escape' && event.key !== 'Tab') return;

    // Escape, or the arrow pointing back at the parent menu, steps out of a
    // submenu one level and lands on the item that owns it.
    if (submenu && (event.key === 'Escape' || event.key === (this.dir?.value === 'rtl' ? 'ArrowRight' : 'ArrowLeft'))) {
      event.preventDefault();
      submenu.close();
      return;
    }

    const focusAt = (index: number): void => {
      event.preventDefault();
      items[index]?.focus({ focusVisible: true });
    };

    switch (event.key) {
      case 'Escape':
        event.preventDefault();
        this.openState.set(false);
        if (ours) wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
        break;
      case 'Tab':
        // Tab closes the menu and moves on, in either direction, from the
        // TRIGGER. Left alone, the browser's Tab runs from the item, and the
        // menu sits in the overlay container at the end of `<body>`: Tab went
        // to the top of the page and Shift+Tab to the footer, and the close
        // then found focus outside the pane and had nothing to hand back. So
        // the trigger takes focus here, synchronously and with no
        // `preventDefault`, and the browser's own Tab carries on from it to
        // its real neighbour — by the time the close runs, focus is already
        // past the pane and `closeOverlay` leaves it there. Not from a field
        // outside the menu, for the reason Escape gives above.
        if (ours) wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
        this.openState.set(false);
        break;
      case 'ArrowDown':
        focusAt(idx < items.length - 1 ? idx + 1 : 0);
        break;
      case 'ArrowUp':
        focusAt(idx > 0 ? idx - 1 : items.length - 1);
        break;
      case 'Home':
        focusAt(0);
        break;
      case 'End':
        focusAt(items.length - 1);
        break;
      default:
        break;
    }
  }

  /**
   * The keys of a menu with no items: a search field, a list of buttons. Tab or
   * an arrow on the trigger walks in, Tab goes through the controls, and past
   * either end it leaves the way it leaves a menu.
   *
   * @returns whether the key was spent here.
   */
  private walkPanel(event: KeyboardEvent): boolean {
    const pane = this.overlayRef?.overlayElement;
    const target = event.target;
    if (!pane || !(target instanceof Node) || event.defaultPrevented) return false;
    const stops = wrGetFocusableElements(pane).filter(el => el.tabIndex >= 0);
    if (stops.length === 0) return false;
    const forward = event.key === 'Tab' && !event.shiftKey;

    if (this.host.nativeElement.contains(target)) {
      if (!forward && event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return false;
      event.preventDefault();
      stops.at(event.key === 'ArrowUp' ? -1 : 0)?.focus({ focusVisible: true });
      return true;
    }
    if (event.key !== 'Tab' || !pane.contains(target)) return false;
    if (document.activeElement !== stops.at(forward ? -1 : 0)) return true;
    if (forward) return false;
    event.preventDefault();
    wrRestoreFocus(this.host.nativeElement, this.focusMonitor);
    this.openState.set(false);
    return true;
  }

  /** The focus stops of `pane`, the root menu's own by default. */
  private getItems(pane = this.overlayRef?.overlayElement): readonly HTMLElement[] {
    return pane ? wrDropdownItems(pane) : [];
  }

  /** Whether `node` is in the root menu or in a submenu open below it. */
  private inMenus(node: unknown): boolean {
    return this.level !== null && wrDropdownLevelOf(this.level, node) !== null;
  }

  /** A `trigger="hover"` menu closes once the pointer is off the trigger and every pane. */
  private onMenusLeave(related: EventTarget | null): void {
    if (this.trigger() !== 'hover') return;
    if (related instanceof Node && this.host.nativeElement.contains(related)) return;
    if (this.inMenus(related)) return;
    this.openState.set(false);
  }

  private focusItemAt(index: number): void {
    const items = this.getItems();
    if (items.length === 0) return;
    const clamped = ((index % items.length) + items.length) % items.length;
    items[clamped]?.focus();
  }

  private readonly onOverlayMouseLeave = (event: MouseEvent): void => this.onMenusLeave(event.relatedTarget);
}
