/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceNumberProperty } from '@angular/cdk/coercion';
import {
  type ConnectedPosition,
  type FlexibleConnectedPositionStrategyOrigin,
  type OverlayRef,
  ScrollStrategyOptions,
} from '@angular/cdk/overlay';
import { ComponentPortal } from '@angular/cdk/portal';
import { isPlatformBrowser } from '@angular/common';
import {
  type ComponentRef,
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  PLATFORM_ID,
  type Signal,
  computed,
  inject,
  input,
  output,
  signal,
} from '@angular/core';

import { wrReadI18nText, useI18nFormatter } from 'ngwr/i18n';
import { WR_OVERLAY, wrFollowDirection } from 'ngwr/overlay';
import { WrPlatform } from 'ngwr/platform';
import { wrIsComposing, wrToClassList, wrCheckStyles, wrFoldSearchText, type WrClassInput } from 'ngwr/utils';

import { getCaretCoordinates } from './caret';
import { WrMentionPanel, wrMentionOptionId } from './mention-panel';
import type { WrMentionCommit, WrMentionItem } from './types';

interface ActiveState {
  trigger: string;
  query: string;
  startIndex: number;
  /** Raised by `open()`: the trigger is not in the text, so a commit adds it. */
  implicit: boolean;
}

/**
 * Deterministic under prerender, unlike `wrRandomId()` — `aria-controls` is a
 * static host binding, so it renders on the server too, and a random value would
 * differ between that render and the hydrated client.
 */
let mentionUid = 0;

/** Gap between the caret's line and the panel, on whichever side it opens. */
const CARET_GAP = 4;

/**
 * Below the caret's line first, above it when there is no room — the two sides
 * a caret-anchored list can take. There is no horizontal pair: a panel that
 * jumped to the other side of the caret would read as a different widget, so a
 * caret near the inline end is handled by `withPush` sliding the panel back
 * onto the screen instead. `overlayX: 'start'` is the logical corner, so RTL
 * hangs the panel from the caret's other side without a second table.
 */
const CARET_POSITIONS: ConnectedPosition[] = [
  { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
  { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
];

/**
 * `@`-style mention picker for `<textarea>` and `<input>`. Listens for
 * trigger characters (default `'@'`); when typed at a word boundary, an
 * overlay panel opens at the caret and shows filtered options. Pick with
 * Enter / Tab / click — the trigger + query is replaced with the inserted
 * value plus a trailing space.
 *
 * @example
 * ```html
 * <textarea
 *   wrMention
 *   [wrMentionItems]="users"
 *   [displayWith]="userLabel"
 *   (wrMentionSelected)="onMention($event)"
 * ></textarea>
 * ```
 *
 * @see https://ngwr.dev/reference/components/mention
 */
@Directive({
  selector: '[wrMention]',
  exportAs: 'wrMention',
  host: {
    '(input)': 'onInput()',
    '(click)': 'onClick()',
    '(keyup)': 'onCaretMove($event)',
    '(keydown)': 'onKeydown($event)',
    '(blur)': 'onBlur()',

    // The IME pair. `isComposing` on a `keydown` answers "did the input method
    // take this key", which is a different question from "is a conversion open
    // right now" — on the committing keystroke the two disagree by design — and
    // detection runs from `input` and `keyup`, where there is no such flag to
    // read. So the state is tracked here and the detector consults it.
    '(compositionstart)': 'onCompositionStart()',
    '(compositionend)': 'onCompositionEnd()',

    // The host keeps its implicit `role="textbox"`. It is NOT a combobox: this
    // field holds prose and the mention is one fragment inside it, not the
    // field's value. `role="combobox"` is also flatly disallowed on `<textarea>`
    // by ARIA in HTML (axe: `aria-allowed-role`), and it would drop
    // `aria-multiline`, which combobox does not support — so a screen reader
    // would stop reporting the field as multi-line for the whole editing
    // session, not just while the popup is open.
    //
    // Static, because `aria-autocomplete` describes a permanent capability of
    // the field; ARIA says authors SHOULD NOT toggle it to signal that
    // suggestions are currently showing. Being static is also what makes the
    // feature discoverable — it is announced on focus, before the user types a
    // trigger char.
    'aria-autocomplete': 'list',
    // Required alongside `aria-autocomplete="list"`, and must name the popup's
    // role. Measured clean on a textbox with axe-core 4.13.
    'aria-haspopup': 'listbox',
    // Also static, and deliberately left pointing at an id that only exists
    // while the panel is open: gating it would mean gating `aria-autocomplete`
    // too. An unresolved `aria-controls` is a manual-review note in axe, never a
    // violation — unlike `aria-activedescendant`, which is an author error.
    //
    // This is the attribute that legalises the whole design: for a textbox
    // controlling a popup, `aria-activedescendant` is allowed to name an element
    // owned by the *controlled* element, which is how the reference reaches into
    // the CDK overlay's separate DOM subtree at all.
    '[attr.aria-controls]': 'listboxId',
    '[attr.aria-activedescendant]': 'activeOptionId()',

    // No `aria-expanded`. It is not a supported state of `role="textbox"` —
    // axe rates it a *critical* `aria-allowed-attr` violation — so the
    // "a list appeared" signal cannot be an ARIA state here. That is what the
    // live region below is for; it is load-bearing, not decoration.
  },
})
export class WrMention<T extends WrMentionItem = WrMentionItem> {
  /** Items to filter against the typed query. */
  readonly wrMentionItems = input<readonly T[]>([]);

  /** Trigger characters that open the panel. @default ['@'] */
  readonly triggers = input<readonly string[]>(['@']);

  /** Maps an item to its display label. @default `item.label` */
  readonly displayWith = input<(item: T) => string>((item: T) => item.label);

  /**
   * Returns the text to insert into the textarea on commit. Receives the
   * picked item and the trigger char. @default `${trigger}${displayWith(item)}`
   */
  readonly valueWith = input<((item: T, trigger: string) => string) | null>(null);

  /** Custom filter. @default case-insensitive `includes` over `displayWith(item)`. */
  readonly filterWith = input<((query: string, item: T) => boolean) | null>(null);

  /** Maximum number of items shown in the panel. @default 8 */
  readonly maxResults = input(8, { transform: (v: unknown): number => Math.max(1, coerceNumberProperty(v, 8)) });

  /**
   * Extra CSS classes for the suggestion panel's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   */
  readonly panelClass = input<WrClassInput>(null);

  /** Emits the selected item, trigger, and query whenever the user commits. */
  readonly wrMentionSelected = output<WrMentionCommit<T>>();

  private readonly host = inject<ElementRef<HTMLTextAreaElement | HTMLInputElement>>(ElementRef);
  private readonly overlay = inject(WR_OVERLAY);
  /**
   * Optional inject: `Directionality` is root-provided, so this is never null in
   * an app — but a bare `TestBed` that provides nothing should still get a
   * directive that works, and defaulting to LTR is the honest fallback.
   */
  private readonly dir = inject(Directionality, { optional: true });
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
  /** Android keyboards hold ordinary words in a composition until the space after them. */
  private readonly android = /android/i.test(inject(WrPlatform).userAgent ?? '');

  private overlayRef: OverlayRef | null = null;
  private panelRef: ComponentRef<WrMentionPanel> | null = null;
  /**
   * Where the caret sits INSIDE the field — its offset from the field's
   * top-left corner, plus the height of the line it is on. Mutated in place by
   * `show()`, never replaced: `caretAnchor()` closes over this object.
   */
  private readonly caretOffset = { dx: 0, dy: 0, lineHeight: 0 };
  private state: ActiveState | null = null;
  private filteredFrom: readonly unknown[] = [];
  private readonly activeIndex = signal(0);
  private readonly filteredItems = signal<readonly T[]>([]);
  private readonly panelOpen = signal(false);
  private blurClose: ReturnType<typeof setTimeout> | undefined;

  /** Whether the suggestion panel is open. */
  readonly isOpen: Signal<boolean> = this.panelOpen.asReadonly();

  /** @internal — read by the `aria-controls` host binding. */
  protected readonly listboxId = `wr-mention-listbox-${++mentionUid}`;

  private readonly listLabel = wrReadI18nText('mention.listbox', 'Mentions');
  private readonly availableText = useI18nFormatter('mention.available', 'Matches available: {{count}}');
  private readonly insertedText = useI18nFormatter('mention.inserted', 'Inserted: {{label}}');

  /**
   * `aria-activedescendant`, or `null`.
   *
   * Gated hard on `isOpen()`, which is only set once the panel's options are
   * actually in the DOM. An id that resolves to nothing is an author error, and
   * the failure mode is silent: the browser does not complain, it simply stops
   * firing the event that makes a screen reader speak the option. Same
   * discipline `tree.ts` uses for its virtualized rows.
   */
  protected readonly activeOptionId = computed<string | null>(() => {
    if (!this.isOpen()) return null;
    const index = this.activeIndex();
    return index >= 0 && index < this.filteredItems().length ? wrMentionOptionId(this.listboxId, index) : null;
  });

  /**
   * Polite live region, parked on `<body>`.
   *
   * Not inside the panel: `close()` disposes the overlay on every keystroke that
   * leaves a mention, so a region living there would be recreated constantly —
   * and a live region has to be in the DOM *before* its text changes to be
   * announced at all. It also could not announce the two cases that matter most,
   * since in both the panel is already gone: "nothing matched" and "inserted X".
   *
   * Not a sibling of the host either — that would land inside the consumer's
   * markup and start matching their `+`, `~` and `:nth-child()` selectors.
   */
  private liveRegion: HTMLElement | null = null;

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('mention');
    if (this.isBrowser) {
      const doc = this.host.nativeElement.ownerDocument;
      const region = doc.createElement('div');
      region.className = 'wr-mention__status';
      region.setAttribute('role', 'status');
      doc.body.appendChild(region);
      this.liveRegion = region;
    }

    this.destroyRef.onDestroy(() => {
      this.close();
      this.liveRegion?.remove();
      this.liveRegion = null;
    });
  }

  private announce(message: string): void {
    if (this.liveRegion) this.liveRegion.textContent = message;
  }

  // Host listeners

  /**
   * True between `compositionstart` and `compositionend`.
   *
   * Detection must not run on the half-built text an IME leaves in the field:
   * `@やま` is a reading on its way to `@山田`, and matching the reading opens a
   * panel that then eats the Enter meant to accept the conversion. So the field
   * is read once, on `compositionend`, when the text is real.
   *
   * Never raised on Android, where waiting would hide the list until the word
   * it filters by is over.
   */
  private composing = false;

  /** @internal */
  protected onCompositionStart(): void {
    if (this.android) return;
    this.composing = true;
    // A panel opened before the conversion started would take the arrows and the
    // Enter that now belong to the candidate window.
    this.close();
  }

  /** @internal */
  protected onCompositionEnd(): void {
    this.composing = false;
    // The committed text is only in the field now, so this is the first honest
    // read of it.
    this.detect();
  }

  /** @internal */
  protected onInput(): void {
    if (this.composing) return;
    this.detect();
  }

  /** @internal */
  protected onClick(): void {
    this.detect();
  }

  /** @internal */
  protected onCaretMove(event: KeyboardEvent): void {
    if (this.composing || wrIsComposing(event)) return;
    // Every key `onKeydown` already consumed, Escape included: its keyup would
    // re-detect at a caret that is still sitting inside the mention and reopen the
    // panel Escape had just dismissed. A synthetic keydown-only Escape hides that
    // — the real gesture is a pair, and the second half undid the first.
    if (
      event.key === 'ArrowUp' ||
      event.key === 'ArrowDown' ||
      event.key === 'Enter' ||
      event.key === 'Tab' ||
      event.key === 'Escape'
    ) {
      return;
    }
    this.detect(true);
  }

  /** @internal */
  protected onKeydown(event: KeyboardEvent): void {
    // The key is the input method's while a conversion is open — Enter accepts a
    // candidate, Escape cancels the reading, the arrows walk the candidate list.
    // `this.composing` is deliberately not consulted: on Safari's committing
    // keystroke it has already gone false, and `isComposing` covers that case
    // through the 229 sentinel.
    if (wrIsComposing(event)) return;
    if (!this.state) return;
    const list = this.filteredItems();
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        if (list.length > 0) this.setActive((this.activeIndex() + 1) % list.length);
        break;
      case 'ArrowUp':
        event.preventDefault();
        if (list.length > 0) this.setActive((this.activeIndex() - 1 + list.length) % list.length);
        break;
      case 'Enter':
      case 'Tab': {
        const item = list[this.activeIndex()];
        if (item) {
          event.preventDefault();
          this.commit(item);
        }
        break;
      }
      case 'Escape':
        event.preventDefault();
        // The panel is the innermost thing Escape can dismiss, so it keeps the
        // key: without this, the same press also closed the dialog / drawer /
        // window the field sits in.
        //
        // `preventDefault()` alone buys nothing — every host overlay matches on
        // `event.key` and none of them looks at `defaultPrevented` — and letting
        // CDK's `OverlayKeyboardDispatcher` sort it out does not work either.
        // The dispatcher walks the stack newest-first and stops at the first
        // overlay with a `keydownEvents()` subscriber; this panel has none (it
        // is driven from the field's own handler, which runs at the target
        // before the body-phase dispatcher), so Escape falls straight through to
        // the overlay underneath.
        event.stopPropagation();
        this.close();
        break;
      default:
        break;
    }
  }

  /** @internal */
  protected onBlur(): void {
    // Defer so option mousedown lands first.
    clearTimeout(this.blurClose);
    this.blurClose = setTimeout(() => this.close(), 120);
  }

  // Detection

  // `sameAsOpen` skips the work when the panel already shows this exact trigger, query and
  // start: the keyup of a typed character follows the `input` that measured it.
  private detect(sameAsOpen = false): boolean {
    const el = this.host.nativeElement;
    if (el.disabled || el.readOnly) {
      this.close();
      return false;
    }
    const caret = el.selectionStart ?? 0;
    const text = el.value.substring(0, caret);
    const triggers = this.triggers();

    // Walk back from the caret looking for a trigger char with whitespace
    // (or start-of-string) immediately before it. Stop on whitespace.
    let i = caret;
    while (i > 0) {
      const ch = text[i - 1];
      if (triggers.includes(ch)) {
        const before = i - 2 >= 0 ? text[i - 2] : '';
        if (i - 2 < 0 || /\s/.test(before)) {
          const query = text.substring(i);
          this.activate(ch, query, i - 1, false, sameAsOpen);
          return true;
        }
        break;
      }
      if (/\s/.test(ch)) break;
      i--;
    }
    // A panel `open()` raised has no trigger in the text to find. It lasts while
    // the caret stays at or past the spot it opened at with no whitespace
    // between, and the text typed there is the query, as after a typed trigger.
    const implicit = this.state?.implicit ? this.state : null;
    if (implicit && caret >= implicit.startIndex) {
      const query = text.substring(implicit.startIndex);
      if (!/\s/.test(query)) {
        this.activate(implicit.trigger, query, implicit.startIndex, true, sameAsOpen);
        return true;
      }
    }
    this.close();
    return false;
  }

  private activate(trigger: string, query: string, startIndex: number, implicit = false, sameAsOpen = false): void {
    const open = this.state;
    if (
      sameAsOpen &&
      open &&
      this.panelOpen() &&
      open.trigger === trigger &&
      open.query === query &&
      open.startIndex === startIndex &&
      open.implicit === implicit &&
      this.filterInputs().every((value, i) => value === this.filteredFrom[i])
    ) {
      return;
    }
    this.state = { trigger, query, startIndex, implicit };
    const previousCount = this.filteredItems().length;
    this.filteredFrom = this.filterInputs();
    const filtered = this.filter(query).slice(0, this.maxResults());
    this.filteredItems.set(filtered);
    if (filtered.length === 0) {
      // Announce *after* closing: `close()` clears the region, so announcing
      // first would wipe the message before a screen reader reached it.
      this.close();
      this.announce(this.availableText({ count: 0 }));
      return;
    }
    this.setActive(Math.min(this.activeIndex(), filtered.length - 1));
    this.show();
    // Only when the size actually changes. Re-announcing the same count on every
    // keystroke would talk over the per-option speech from activedescendant.
    if (filtered.length !== previousCount) this.announce(this.availableText({ count: filtered.length }));
  }

  /** What `filter()` and the result cap read, so a skipped refresh never shows a stale list. */
  private filterInputs(): readonly unknown[] {
    return [this.wrMentionItems(), this.filterWith(), this.displayWith(), this.maxResults()];
  }

  private filter(query: string): readonly T[] {
    const items = this.wrMentionItems();
    const custom = this.filterWith();
    const display = this.displayWith();
    if (!query) return items;
    if (custom) return items.filter(item => custom(query, item));
    const q = wrFoldSearchText(query);
    return items.filter(item => wrFoldSearchText(display(item)).includes(q));
  }

  private setActive(i: number): void {
    this.activeIndex.set(i);
    this.panelRef?.setInput('activeIndex', i);
  }

  // Overlay

  /**
   * The overlay's anchor: the caret's line box, grown by the gap the panel
   * keeps from the text, as a zero-WIDTH virtual origin in viewport
   * coordinates. Inflating the rect rather than passing `offsetY` is what keeps
   * `withPush` honest — CDK applies a position offset as a `transform` AFTER it
   * has clamped, so a pushed panel would land the offset off the screen edge.
   *
   * Live getters, not a snapshot, and that is the whole of the scroll fix.
   * `getCaretCoordinates` answers in viewport coordinates, which a
   * `GlobalPositionStrategy` froze at the instant of the keystroke: the panel
   * then stayed pinned to the screen while the page scrolled out from under it
   * (150px of scroll, 150px of drift, ending up over unrelated content). CDK
   * re-reads a virtual origin on every `apply()`, so pinning it to the FIELD's
   * live rect is what turns `reposition()` into a real re-anchor.
   *
   * Only the caret's offset inside the field is captured up front. Measuring it
   * runs the mirror-div pass in `caret.ts` — a full layout read, far too
   * expensive to repeat per scroll event — and it cannot change without a
   * keystroke, which re-enters `show()` anyway.
   */
  private caretAnchor(): FlexibleConnectedPositionStrategyOrigin {
    const field = this.host.nativeElement;
    const offset = this.caretOffset;
    return {
      width: 0,
      get x(): number {
        return field.getBoundingClientRect().left + offset.dx;
      },
      get y(): number {
        return field.getBoundingClientRect().top + offset.dy - CARET_GAP;
      },
      get height(): number {
        return offset.lineHeight + CARET_GAP * 2;
      },
    };
  }

  /**
   * Opens the panel at the caret, as typing a trigger does, and focuses the
   * field: the panel never takes focus, it reads the arrows and Enter from the
   * field.
   *
   * With the caret inside a mention (`@al|`) the list is filtered by that text,
   * as the next keystroke would filter it. Anywhere else it opens with the whole
   * list on the first of `triggers`, text typed from there on filters it, and a
   * pick inserts the trigger and the label at the caret. No match closes it and
   * announces so, as typing does. Nothing happens while it is already open,
   * while the field is disabled or read-only, or during an IME composition,
   * where typing opens nothing either.
   */
  open(): void {
    if (!this.isBrowser || this.composing || this.isOpen()) return;
    const el = this.host.nativeElement;
    if (el.disabled || el.readOnly) return;
    // A click on the control that calls this blurred the field a moment ago,
    // and the close that blur scheduled would take the panel away again.
    clearTimeout(this.blurClose);
    el.focus();
    if (this.detect()) return;
    this.activate(this.triggers()[0] ?? '', '', el.selectionStart ?? el.value.length, true);
  }

  /** Closes the panel. Nothing happens while it is closed. */
  close(): void {
    if (this.overlayRef) {
      this.overlayRef.dispose();
      this.overlayRef = null;
      this.panelRef = null;
    }
    this.panelOpen.set(false);
    this.state = null;
    this.activeIndex.set(0);
    this.filteredItems.set([]);
    this.announce('');
  }

  private show(): void {
    const el = this.host.nativeElement;
    // A blur just before would otherwise close the panel this opens, unless the field is still unfocused.
    // `:focus`, not `activeElement`: inside a shadow root the document reports the host.
    if (el.matches(':focus')) clearTimeout(this.blurClose);
    const caret = el.selectionStart ?? 0;
    const { top, left, lineHeight } = getCaretCoordinates(el, caret);
    const field = el.getBoundingClientRect();
    this.caretOffset.dx = left - field.left;
    this.caretOffset.dy = top - field.top;
    this.caretOffset.lineHeight = lineHeight;

    if (!this.overlayRef) {
      this.overlayRef = this.overlay.create({
        // Flexible, not global: a global strategy has no anchor and no fallback
        // positions, so the panel was always drawn downward from the caret no
        // matter how little room was left below it — half the list ended up
        // under the fold, unreachable by pointer AND invisible to a sighted
        // keyboard user walking it with `aria-activedescendant` (WCAG 2.4.11).
        positionStrategy: this.overlay
          .position()
          .flexibleConnectedTo(this.caretAnchor())
          // The panel sizes itself (`max-height` on the list); the flip above
          // and `withPush` are the whole answer to a cramped viewport.
          .withFlexibleDimensions(false)
          .withPush(true)
          .withPositions(CARET_POSITIONS),
        scrollStrategy: this.scrollStrategies.reposition(),
        panelClass: wrToClassList('wr-mention-overlay', this.panelClass()),
      });

      // Once per mention SESSION, which is the same thing as once per ref here:
      // the block this sits in is the only place one is created, and `close()`
      // is the only place one is disposed. No callback — `CARET_POSITIONS`
      // carries no `offsetX` to mirror, by the design noted at the table, so
      // `setDirection` plus the reposition the helper already does is the whole
      // of it: the panel hangs off the caret's other side and the list inside
      // reads the way the page now does.
      wrFollowDirection(this.overlayRef, this.dir, this.injector);

      const portal = new ComponentPortal(WrMentionPanel);
      const ref = this.overlayRef.attach(portal);
      this.panelRef = ref;
      ref.setInput('displayWith', this.displayWith());
      ref.setInput('listboxId', this.listboxId);
      // Read once here rather than bound: the panel is created per open, and by
      // then the catalog has long landed.
      ref.setInput('listLabel', this.listLabel());
      ref.instance.picked.subscribe(item => this.commit(item as T));
      ref.instance.hovered.subscribe(i => this.setActive(i));
    }
    // No `else` re-building the strategy: the anchor reads `caretOffset` and the
    // field's live rect, both of which the lines above have already refreshed.

    this.panelRef?.setInput('items', this.filteredItems());
    this.panelRef?.setInput('activeIndex', this.activeIndex());

    // Render the panel's own view NOW, before `aria-activedescendant` is allowed
    // to name one of its options. `attach()` inserts the host element but leaves
    // it empty — the panel is a separate root view, so on the first open the
    // `<li>` being referenced does not exist anywhere in the document yet.
    // Waiting for the next tick would leave a window where the reference dangles
    // and the announcement is lost with no error anywhere.
    this.panelRef?.changeDetectorRef.detectChanges();
    // Place it only now, with the options rendered: which side of the caret the
    // panel takes is decided by measuring it, and `attach()` defers CDK's own
    // first placement into `afterNextRender` — a frame in which the panel would
    // be painted, full size and fully opaque, at the overlay container's
    // top-left corner.
    this.overlayRef.updatePosition();
    this.panelOpen.set(true);
  }

  private commit(item: T): void {
    // Snapshot the state up front. `dispatchEvent` below re-enters this directive
    // synchronously: the listener runs `detect()`, and because assigning
    // `el.value` has already parked the caret at the end of the text — past the
    // space this method appends — `detect()` finds no trigger and calls
    // `close()`, which nulls `this.state`. Reading `this.state` after that line
    // threw, so `wrMentionSelected` never fired for anyone.
    const state = this.state;
    if (!state) return;

    const el = this.host.nativeElement;
    if (el.disabled || el.readOnly) {
      this.close();
      return;
    }
    const value = el.value;
    const caret = el.selectionStart ?? value.length;
    const valueFn = this.valueWith();
    const label = this.displayWith()(item);
    const inserted = valueFn ? valueFn(item, state.trigger) : `${state.trigger}${label}`;
    const replacement = `${inserted} `;
    const before = value.substring(0, state.startIndex);
    const after = value.substring(caret);
    const next = before + replacement + after;

    el.value = next;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    const nextCaret = (before + replacement).length;
    el.setSelectionRange(nextCaret, nextCaret);
    this.wrMentionSelected.emit({ item, trigger: state.trigger, query: state.query });

    // Announce after `close()`, never before — it clears the live region.
    // Committing is otherwise silent: the panel simply vanishes.
    this.close();
    this.announce(this.insertedText({ label }));
  }
}
