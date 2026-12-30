/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { type CdkDrag, type CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  type WritableSignal,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  viewChild,
} from '@angular/core';

import { wrReadI18nText, useI18nFormatter } from 'ngwr/i18n';

import { WR_SORTABLE_LIST, WR_SORTABLE_LISTS } from './tokens';
import type {
  WrSortableCanEnter,
  WrSortableListContext,
  WrSortableMoveEnd,
  WrSortableMoveEvent,
  WrSortableReorderEvent,
} from './types';

/** Whether `b` comes after `a` in the document. */
function follows(a: HTMLElement, b: HTMLElement): boolean {
  // eslint-disable-next-line no-bitwise -- compareDocumentPosition answers with a bitmask
  return (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0;
}

/** Counted, not random: the list prerenders, so the id has to match on rehydration. */
let sortableListUid = 0;

/** Where the dragged item is now: the items can be replaced while it is held. */
function indexAtDrop<T>(items: readonly T[], event: Pick<CdkDragDrop<unknown>, 'item' | 'previousIndex'>): number {
  const item = event.item?.data as T;
  if (items[event.previousIndex] === item) return event.previousIndex;
  const found = items.indexOf(item);
  return found < 0 ? event.previousIndex : found;
}

/**
 * Drag-to-reorder list. Wraps CDK's `cdkDropList` + `cdkDrag` with a
 * signal-based items binding — the source array is updated in place and
 * emitted via 2-way `[(items)]`.
 *
 * Write the loop yourself and project a `<wr-sortable-item>` per row. Until
 * v15 the list owned the loop and rendered one unnamed `<ng-template
 * let-row let-i="index">`, which said nothing in the markup about where those
 * variables came from and gave a row no way to carry anything of its own. Put
 * `wrDragHandle` on an element inside a row to restrict drag start to a
 * handle; there is no input for it, the directive's presence is the switch.
 *
 * Every row is a tab stop: Space or Enter picks it up, the arrow keys move it,
 * Space or Enter drops it and Escape puts it back. CDK's `cdkDrag` ships no key
 * handling of its own, so without this the component's only function was
 * unreachable from a keyboard.
 *
 * Reading direction: a `horizontal` list follows the VISUAL order, so under
 * `dir="rtl"` ArrowLeft moves the held row toward the higher index — the same
 * rule `wr-slider` applies to its track. A vertical list never mirrors.
 *
 * What that does NOT answer is WCAG 2.5.7, which asks for a POINTER alternative
 * to the drag. Click-to-pick-up is the obvious candidate and is not safe here:
 * the CDK's drag-drop bundle installs no click suppressor of any kind, so the
 * mouseup ending a drag still produces a click, and a row that grabbed itself on
 * click would be picking itself straight back up. A visible move-up /
 * move-down affordance is the remaining answer, and that is a design change.
 *
 * Lists that share a `group` exchange items, by drag and by keyboard. The
 * target list emits `move` once, and both lists write `[(items)]`; `reorder`
 * stays for a move inside one list. Lists find each other through a root
 * registry and are handed to `cdkDropListConnectedTo`, not through
 * `cdkDropListGroup`, which needs a common ancestor directive and so cannot
 * join lists that live in separate components.
 *
 * @example
 * ```html
 * <wr-sortable-list [(items)]="rows" (reorder)="onReorder($event)">
 *   @for (row of rows(); track row.id) {
 *     <wr-sortable-item>
 *       <span wrDragHandle>≡</span>
 *       {{ row.label }}
 *     </wr-sortable-item>
 *   }
 * </wr-sortable-list>
 * ```
 *
 * @see https://ngwr.dev/reference/components/sortable-list
 */
@Component({
  selector: 'wr-sortable-list',
  templateUrl: './sortable-list.html',
  styleUrl: './sortable-list.scss',
  encapsulation: ViewEncapsulation.None,
  // On the host, not in the template: rows are projected, and a projected
  // `cdkDrag` resolves its drop list through the element injector, which
  // never passes through this component's own view.
  hostDirectives: [CdkDropList],
  host: {
    class: 'wr-sortable-list',
    '[class.wr-sortable-list--connected]': '!!group()',
    '[class.wr-sortable-list--empty]': 'items().length === 0',
    '[attr.id]': 'id() ?? fallbackId',
  },
  providers: [{ provide: WR_SORTABLE_LIST, useExisting: WrSortableList }],
})
export class WrSortableList<T = unknown> implements WrSortableListContext {
  /** Items to render. Two-way — emits the reordered array on drop. */
  readonly items = model.required<T[]>();

  /** Layout direction. Drives CDK's `cdkDropListOrientation`. @default 'vertical' */
  readonly orientation = input<'vertical' | 'horizontal'>('vertical');

  /** Disable all dragging. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /** Locked axis — restrict drag movement to one axis even diagonally. */
  readonly lockAxis = input<'x' | 'y' | undefined>(undefined);

  /**
   * Delay (ms) before a drag begins after the pointer goes down. The touch
   * delay is the fix for the classic CDK touch snag: without it, the
   * `touch-action: none` CDK puts on each item blocks scrolling the list on a
   * phone. With a small touch delay, a quick swipe scrolls and a brief hold
   * starts the drag; mouse stays instant. Pass a single number to apply one
   * delay to both pointers. @default { touch: 150, mouse: 0 }
   */
  readonly dragStartDelay = input<number | { touch: number; mouse: number }>({ touch: 150, mouse: 0 });

  /**
   * Name of the group this list belongs to. Lists with the same group exchange
   * items, wherever they sit in the page. @default null
   */
  readonly group = input<string | null>(null);

  /**
   * Refuses an item coming from another list of the group, by drag and by
   * keyboard alike. An item can always return to the list it left.
   * @default null
   */
  readonly canEnter = input<WrSortableCanEnter<T> | null>(null);

  /**
   * Accessible name of the list. A keyboard move into this list announces it;
   * without one the announcement falls back to the list's position in the group.
   * @default null
   */
  readonly ariaLabel = input<string | null>(null);

  /** The host's `id`, and what tells the lists of a `move` apart. Generated when omitted. */
  readonly id = input<string>();

  /** Fired after a successful reorder with the new array + indices. Not fired for a move between lists. */
  readonly reorder = output<WrSortableReorderEvent<T>>();

  /**
   * Fired once on the list an item ARRIVED in from another list of the group,
   * after both lists have written `items`. The list it left emits nothing but
   * `itemsChange`.
   */
  readonly move = output<WrSortableMoveEvent<T>>();

  private readonly injector = inject(Injector);
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly dropList = inject<CdkDropList<WrSortableList<T>>>(CdkDropList, { self: true });
  private readonly lists = inject(WR_SORTABLE_LISTS) as unknown as WritableSignal<readonly WrSortableList<T>[]>;
  private readonly listEl = viewChild.required<ElementRef<HTMLElement>>('list');

  /** The other lists of this list's group. */
  private readonly peers = computed(() => {
    const group = this.group();
    return group ? this.lists().filter(list => list !== this && list.group() === group) : [];
  });

  /**
   * Ambient reading direction, for the keyboard path.
   *
   * Optional so a bare `TestBed` — or any consumer that never set a direction —
   * needs no provider; `Directionality` is root-provided, so `null` only ever
   * means "nobody asked", which is LTR. Nothing caches a direction-derived
   * value: `isRtl()` is read inside the key handler, so a runtime flip needs no
   * subscription to `Directionality.change`.
   *
   * The POINTER path already mirrors without this — `cdkDropList` injects
   * `Directionality` itself and feeds it to `DropListRef.withDirection`, so a
   * horizontal drag has always followed the visual order. The keyboard path was
   * the half that did not, which is why the two disagreed.
   */
  private readonly dir = inject(Directionality, { optional: true });

  /**
   * The rows, in projection order, which is the order the consumer's own loop
   * rendered them in — so a row's position here IS its index into `items()`.
   *
   * Collected on construction rather than through `contentChildren`, because
   * the keyboard path has to resolve an index DURING a keydown and a query
   * signal is only guaranteed current after change detection. A row that
   * Angular destroys drops out on the next lookup: the element is gone from
   * the DOM, so `indexOf` cannot find it and the stale entry is swept then.
   */
  private readonly rows: { readonly host: ElementRef<HTMLElement> }[] = [];

  /** Row positions for one `items` array and row count, so a change sorts once however many rows ask. */
  private positions: {
    readonly items: unknown;
    readonly count: number;
    readonly map: Map<unknown, number>;
  } | null = null;

  /** Index of the row the keyboard is holding, or `null` when nothing is held. */
  readonly grabbedIndex = signal<number | null>(null);

  /** Live-region text. Written by the keyboard path only. */
  protected readonly announcement = signal('');

  private readonly uid = ++sortableListUid;

  /** Links every row to the key model via `aria-describedby`. */
  readonly keyHelpId = `wr-sortable-list-help-${this.uid}`;

  protected readonly fallbackId = `wr-sortable-list-${this.uid}`;

  private readonly keyHelp = wrReadI18nText(
    'sortableList.keyHelp',
    'Press Space to pick this item up, then use the arrow keys to move it. ' +
      'Press Space again to drop it, or Escape to put it back.'
  );
  private readonly groupKeyHelp = wrReadI18nText(
    'sortableList.groupKeyHelp',
    'Press Space to pick this item up, then use the arrow keys to move it, within its list or into the next one. ' +
      'Press Space again to drop it, or Escape to put it back.'
  );
  protected readonly resolvedKeyHelp = computed(() => (this.group() ? this.groupKeyHelp() : this.keyHelp()));

  private readonly grabbedText = useI18nFormatter('sortableList.grabbed', 'Grabbed. {{index}} of {{total}}.');
  private readonly movedText = useI18nFormatter('sortableList.moved', '{{index}} of {{total}}.');
  private readonly droppedText = useI18nFormatter('sortableList.dropped', 'Dropped. {{index}} of {{total}}.');
  private readonly cancelledText = wrReadI18nText('sortableList.cancelled', 'Move cancelled.');
  private readonly movedToText = useI18nFormatter('sortableList.movedTo', 'Moved to {{list}}. {{index}} of {{total}}.');
  private readonly listPositionText = useI18nFormatter('sortableList.listPosition', 'list {{index}} of {{total}}');

  /** The array the grabbed index points into. */
  private heldItems: readonly T[] | null = null;

  /** Where the held row started, which can be another list. Escape puts it back there. */
  private grabOrigin: WrSortableMoveEnd<T> | null = null;

  /** True while a keyboard move is handing focus back — see `onRowFocusout`. */
  private restoringFocus = false;

  constructor() {
    this.lists.update(lists => [...lists, this]);
    inject(DestroyRef).onDestroy(() => this.lists.update(lists => lists.filter(list => list !== this)));

    const dropList = this.dropList;
    dropList.data = this;
    dropList.elementContainerSelector = '.wr-sortable-list__list';
    dropList.enterPredicate = (drag: CdkDrag<T>) => {
      const from = drag.dropContainer?.data as WrSortableList<T> | undefined;
      return !!from && this.accepts(drag.data, from);
    };
    dropList.dropped.subscribe((event: CdkDragDrop<WrSortableList<T>>) => this.onDrop(event));

    // Assigned, not bound: a host directive's inputs are out of a host binding's reach.
    effect(() => {
      dropList.id = this.id() ?? this.fallbackId;
      dropList.orientation = this.orientation();
      dropList.disabled = this.disabled();
      dropList.connectedTo = this.peers().map(list => list.dropList);
    });

    // The CDK resolves the selector above only on the list a drag STARTS in. A
    // list that only ever receives would append the placeholder to the host,
    // beside the rows' container rather than in it.
    afterNextRender(() => dropList._dropListRef.withElementContainer(this.listEl().nativeElement));
  }

  /** Rows whose pointer drag Escape cancelled; the drop that follows is ignored. */
  private readonly cancelledDrags = new WeakSet<object>();

  /** @internal A row's pointer drag was cancelled with Escape. */
  cancelDrag(drag: object): void {
    this.cancelledDrags.add(drag);
  }

  private onDrop(event: CdkDragDrop<WrSortableList<T>>): void {
    if (event.item && this.lists().some(list => list.cancelledDrags.delete(event.item))) return;
    if (event.previousContainer !== event.container) {
      const source = event.previousContainer.data;
      const index = indexAtDrop(source.items(), event);
      const item = source.removeAt(index);
      this.insertAt(item, event.currentIndex);
      this.move.emit({
        item,
        from: { list: source, index },
        to: { list: this, index: event.currentIndex },
      });
      return;
    }
    if (event.previousIndex === event.currentIndex) return;
    const previousIndex = indexAtDrop(this.items(), event);
    const next = this.items().slice();
    moveItemInArray(next, previousIndex, event.currentIndex);
    this.items.set(next);
    this.reorder.emit({
      items: next,
      previousIndex,
      currentIndex: event.currentIndex,
      item: next[event.currentIndex],
    });
  }

  /**
   * The keyboard reorder path: pick up, move, drop — deliberately a two-step
   * grab rather than "an arrow moves the focused row", so that arrowing through
   * a list a user is only reading can never rearrange it.
   *
   * Keys are handled only when the ROW itself is the event target; a button or
   * an input projected into the row template keeps every key it would normally
   * get.
   */
  /** @internal A row registering itself on construction. */
  register(item: { readonly host: ElementRef<HTMLElement> }): void {
    this.rows.push(item);
  }

  /**
   * @internal A row's position among its live siblings.
   *
   * Read off the DOM rather than off the registration order, because a row can
   * be added, removed or moved by the consumer's own loop and construction
   * order survives none of those. Rows whose element has left the document are
   * swept here, which is the only place that can tell.
   */
  indexOf(item: { readonly host: ElementRef<HTMLElement> }): number {
    this.sortRows();
    return this.rows.indexOf(item);
  }

  /**
   * @internal The same answer as `indexOf`, served from a map that is rebuilt
   * only when `items` or the number of rows changes. Reads `items`, so a
   * `computed` that calls it follows every reorder.
   */
  positionOf(item: { readonly host: ElementRef<HTMLElement> }): number {
    const items = this.items();
    let cache = this.positions;
    if (cache?.items !== items || cache.count !== this.rows.length) {
      this.sortRows();
      cache = {
        items,
        count: this.rows.length,
        map: new Map(this.rows.map((row, index) => [row, index] as const)),
      };
      this.positions = cache;
    }
    return cache.map.get(item) ?? -1;
  }

  /**
   * Drops rows whose element has left the document and puts the rest into
   * document order.
   *
   * Its own method because `relocate` needs it too: that one focuses
   * `rows[to]` after the move, and without a re-sort it reached into an array
   * still ordered as the list looked BEFORE the move.
   */
  private sortRows(): void {
    for (let i = this.rows.length - 1; i >= 0; i -= 1) {
      if (!this.rows[i].host.nativeElement.isConnected) this.rows.splice(i, 1);
    }
    this.rows.sort((a, b) => (follows(a.host.nativeElement, b.host.nativeElement) ? -1 : 1));
  }

  /** @internal */
  onRowKeydown(event: KeyboardEvent, index: number): void {
    if (this.disabled() || event.target !== event.currentTarget) return;

    const grabbed = this.grabbedIndex();
    // Items replaced during the grab leave the held row, which the key came from, elsewhere.
    if (grabbed !== null && this.items() !== this.heldItems) {
      // Its start moves along, so Escape and Space count only the user's own moves.
      if (this.grabOrigin?.list === this) {
        const from = Math.min(Math.max(this.grabOrigin.index + index - grabbed, 0), this.items().length - 1);
        this.grabOrigin = { list: this, index: from };
      }
      this.grabbedIndex.set(index);
      this.heldItems = this.items();
    }
    const horizontal = this.orientation() === 'horizontal';
    // The horizontal arrows name a SIDE of the row, so they follow the reading
    // direction: a horizontal list under `dir="rtl"` paints index 0 at the right,
    // so the key that raises the index is ArrowLeft. Raising it on ArrowRight
    // regardless moved the held item away from the arrow the user pressed — the
    // one failure in this set a user cannot rationalise, because it inverts their
    // model of the list silently. The block arrows name a value's direction in a
    // column and never mirror, which is why only the horizontal pair is swapped.
    const rtl = this.dir?.value === 'rtl';
    const inlineForward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const inlineBack = rtl ? 'ArrowRight' : 'ArrowLeft';
    const forward = horizontal ? inlineForward : 'ArrowDown';
    const back = horizontal ? inlineBack : 'ArrowUp';
    // The arrows of the other axis walk the group: columns sit side by side, so
    // a vertical list hands the row over on the inline pair, mirrored like above.
    const nextList = horizontal ? 'ArrowDown' : inlineForward;
    const previousList = horizontal ? 'ArrowUp' : inlineBack;

    if (event.key === ' ' || event.key === 'Enter') {
      event.preventDefault();
      if (grabbed === null) this.grab(index);
      else this.drop();
      return;
    }

    if (grabbed === null) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      // Held only while a row is grabbed — an Escape typed anywhere else has to
      // keep reaching whatever dialog or overlay the list is sitting in.
      event.stopPropagation();
      this.cancelGrab();
      return;
    }

    if (event.key === forward || event.key === back) {
      event.preventDefault();
      this.moveGrabbed(event.key === forward ? 1 : -1);
      return;
    }

    if (this.group() && (event.key === nextList || event.key === previousList)) {
      event.preventDefault();
      this.moveToList(event.key === nextList ? 1 : -1);
    }
  }

  /**
   * Focus leaving a held row ends the gesture as a drop rather than dropping the
   * change on the floor — `[(items)]` has already been written by then, so a
   * silent release would leave `reorder` never reporting a move that happened.
   * The guard is what makes it safe: moving a focused node in the DOM blurs it,
   * so every keyboard move fires this too.
   */
  /** @internal */
  onRowFocusout(): void {
    if (this.restoringFocus || this.grabbedIndex() === null) return;
    this.drop();
  }

  private grab(index: number): void {
    this.grabOrigin = { list: this, index };
    this.grabbedIndex.set(index);
    this.heldItems = this.items();
    this.announcement.set(this.grabbedText(this.position(index)));
  }

  private moveGrabbed(delta: number): void {
    const from = this.grabbedIndex();
    if (from === null) return;
    const to = from + delta;
    if (to < 0 || to >= this.items().length) return;

    this.relocate(from, to);
    this.grabbedIndex.set(to);
    this.announcement.set(this.movedText(this.position(to)));
  }

  /**
   * Hands the held row to the nearest list of the group, in document order,
   * that takes it. A list that refuses is stepped over, since a drag can reach
   * any list of the group and the keyboard must not reach fewer.
   */
  private moveToList(step: 1 | -1): void {
    const from = this.grabbedIndex();
    const origin = this.grabOrigin;
    if (from === null || !origin) return;

    const group = this.groupLists();
    const item = this.items()[from];
    let at = group.indexOf(this) + step;
    while (group[at] && !group[at].accepts(item, origin.list)) at += step;
    const target = group[at];
    if (!target) return;

    this.grabbedIndex.set(null);
    this.grabOrigin = null;
    this.announcement.set('');
    this.removeAt(from);

    const to = Math.min(from, target.items().length);
    target.insertAt(item, to);
    target.grabOrigin = origin;
    target.grabbedIndex.set(to);
    target.heldItems = target.items();
    const list =
      target.ariaLabel() ?? target.listPositionText({ index: group.indexOf(target) + 1, total: group.length });
    target.announcement.set(target.movedToText({ list, ...target.position(to) }));
    target.focusRow(to);
  }

  private drop(): void {
    const to = this.grabbedIndex();
    const origin = this.grabOrigin;
    this.grabbedIndex.set(null);
    this.grabOrigin = null;
    if (to === null || !origin) return;

    this.announcement.set(this.droppedText(this.position(to)));
    if (origin.list !== this) {
      this.move.emit({ item: this.items()[to], from: origin, to: { list: this, index: to } });
      return;
    }
    if (origin.index === to) return;
    // One event per gesture, the way a drag emits one on drop — not one per
    // arrow press, which would put a host that persists on `reorder` through a
    // write per keystroke. `[(items)]` still updates on every press, because
    // the rendered order has to follow the row the user is moving.
    this.reorder.emit({ items: this.items(), previousIndex: origin.index, currentIndex: to, item: this.items()[to] });
  }

  private cancelGrab(): void {
    const from = this.grabbedIndex();
    const origin = this.grabOrigin;
    if (from === null || !origin) return;
    this.grabbedIndex.set(null);
    this.grabOrigin = null;

    if (origin.list === this) {
      if (from !== origin.index) this.relocate(from, origin.index);
      this.announcement.set(this.cancelledText());
      return;
    }
    this.announcement.set('');
    origin.list.insertAt(this.removeAt(from), origin.index);
    origin.list.announcement.set(origin.list.cancelledText());
    origin.list.focusRow(origin.index);
  }

  /** Whether this list takes `item` from another list of the group. */
  private accepts(item: T, from: WrSortableList<T>): boolean {
    return !this.disabled() && (from === this || (this.canEnter()?.(item, from) ?? true));
  }

  /** This list and its peers, in document order. */
  private groupLists(): WrSortableList<T>[] {
    return [this, ...this.peers()].sort((a, b) => (follows(a.host.nativeElement, b.host.nativeElement) ? -1 : 1));
  }

  private removeAt(index: number): T {
    const next = this.items().slice();
    const [item] = next.splice(index, 1);
    this.items.set(next);
    return item;
  }

  private insertAt(item: T, index: number): void {
    const next = this.items().slice();
    next.splice(index, 0, item);
    this.items.set(next);
  }

  private relocate(from: number, to: number): void {
    const next = this.items().slice();
    moveItemInArray(next, from, to);
    this.items.set(next);
    this.heldItems = next;
    this.focusRow(to);
  }

  private focusRow(to: number): void {
    // The row is the same DOM node moved to another slot, and moving a focused
    // node hands focus back to `<body>` — so it has to be taken again once the
    // move has rendered. `afterNextRender`, never a microtask: zoneless change
    // detection runs in a macrotask, so a microtask would fire while the row is
    // still at its old index and focus the wrong one. (jsdom keeps focus across
    // a node move, so no spec here can express that half.)
    this.restoringFocus = true;
    afterNextRender(
      () => {
        // Re-sorted FIRST. `this.rows` is only ever put into document order by
        // `indexOf`, and nothing calls it between the move and here — so the
        // array was still in the order it had BEFORE the move, and `rows[to]`
        // was whichever row used to be at that slot. `sortRows()` is the same
        // sweep-and-sort `indexOf` runs; after it, index `to` is the row the
        // move actually put there.
        this.sortRows();
        this.rows[to]?.host.nativeElement.focus({ focusVisible: true });
        this.restoringFocus = false;
      },
      { injector: this.injector }
    );
  }

  private position(index: number): { index: number; total: number } {
    return { index: index + 1, total: this.items().length };
  }
}

export type { WrSortableCanEnter, WrSortableMoveEnd, WrSortableMoveEvent, WrSortableReorderEvent } from './types';
