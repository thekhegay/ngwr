/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceNumberProperty } from '@angular/cdk/coercion';
import type { ListRange } from '@angular/cdk/collections';
import { CdkVirtualScrollViewport, ScrollingModule } from '@angular/cdk/scrolling';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  TemplateRef,
  type TrackByFunction,
  ViewEncapsulation,
  afterRenderEffect,
  computed,
  contentChild,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';

import type { WrVirtualScrollRange } from './types';

/**
 * Fixed-size virtual scroll viewport.
 *
 * Thin wrapper around CDK's `cdk-virtual-scroll-viewport` with ngwr
 * theming and sensible buffer defaults. Project a single template — it's
 * called per item with `let-item let-index="index"`.
 *
 * @example
 * ```html
 * <wr-virtual-scroll [items]="rows" [itemSize]="32" [height]="320">
 *   <ng-template let-row let-i="index">
 *     <div class="row">{{ i }}. {{ row.name }}</div>
 *   </ng-template>
 * </wr-virtual-scroll>
 * ```
 *
 * @see https://ngwr.dev/reference/components/virtual-scroll
 */
@Component({
  selector: 'wr-virtual-scroll',
  templateUrl: './virtual-scroll.html',
  styleUrl: './virtual-scroll.scss',
  encapsulation: ViewEncapsulation.None,
  imports: [ScrollingModule, NgTemplateOutlet],
  host: {
    class: 'wr-virtual-scroll',
    '[class.wr-virtual-scroll--horizontal]': "orientation() === 'horizontal'",
  },
})
export class WrVirtualScroll<T = unknown> {
  /** Items to render. */
  readonly items = input.required<readonly T[]>();

  /**
   * Per-item pixel size along the scroll axis: the height of a row, or the width
   * of an item when `orientation` is `'horizontal'`. All items must share it.
   * @default 32
   */
  readonly itemSize = input(32, {
    transform: (v: unknown): number => Math.max(1, coerceNumberProperty(v, 32)),
  });

  /**
   * Viewport height. Pass a number (`px`) or any CSS length string
   * (`'80vh'`, `'40rem'`). A horizontal viewport fills the width of its
   * container, and `height` is then the height of the strip. @default 256
   */
  readonly height = input<number | string>(256);

  /**
   * Scroll axis. `'horizontal'` lays the items out in one row along the inline
   * axis, so it follows the text direction. The scroll offsets take the
   * direction from the CDK's `Directionality`, like every ngwr component: the
   * document's `dir`, or a `dir` under `BidiModule`. A bare `dir="rtl"` on an
   * ancestor reverses the row and not the offsets. @default 'vertical'
   */
  readonly orientation = input<'vertical' | 'horizontal'>('vertical');

  /**
   * Pixels of rendered content kept before + after the viewport. CDK
   * keeps adding rows until at least this many pixels are buffered.
   * @default itemSize * 4
   */
  readonly minBufferPx = input<number | undefined>(undefined);

  /**
   * Maximum pixels of buffered content before CDK starts recycling rows.
   * Must be ≥ `minBufferPx`. @default itemSize * 8
   */
  readonly maxBufferPx = input<number | undefined>(undefined);

  /**
   * `trackBy` function for the inner `*cdkVirtualFor`. Defaults to
   * identity (recreates rows when the item reference changes).
   */
  readonly trackBy = input<TrackByFunction<T>>((_, item) => item);

  /**
   * How many items from the end `(nearEnd)` fires at: when the rendered range
   * ends within this many items of the last one.
   * @default 5
   */
  readonly nearEndThreshold = input(5, {
    transform: (v: unknown): number => Math.max(0, coerceNumberProperty(v, 5)),
  });

  /**
   * Fires when the rendered range or the item count changes, with
   * `{ start, end, total }`. The range is what the viewport holds in the DOM,
   * buffer included, and `end` is exclusive. Nothing fires before the viewport
   * has measured itself.
   */
  readonly rangeChange = output<WrVirtualScrollRange>();

  /**
   * Fires when the rendered range comes within `nearEndThreshold` items of the
   * end, once per `items().length`: load the next page here. It fires again
   * only after the count changes, so a page that still leaves the end in the
   * window asks for the next one. An empty list never fires, and the count
   * starts over after one.
   */
  readonly nearEnd = output<WrVirtualScrollRange>();

  protected readonly rowTemplate = contentChild.required(TemplateRef<{ $implicit: T; index: number }>);

  protected readonly viewport = viewChild.required(CdkVirtualScrollViewport);

  protected readonly resolvedHeight = computed(() => {
    const h = this.height();
    return typeof h === 'number' ? `${h}px` : h;
  });

  /**
   * The two buffers, resolved as a PAIR. CDK requires `maxBufferPx >= minBufferPx` and
   * throws `CDK virtual scroll: maxBufferPx must be greater than or equal to minBufferPx`
   * outright otherwise — so resolving them independently meant that setting just one of
   * them, the obvious thing to do, crashed the viewport on construction. Whichever a
   * consumer gave is honoured and the other follows it.
   */
  private readonly buffers = computed<{ readonly min: number; readonly max: number }>(() => {
    const size = this.itemSize();
    const min = this.minBufferPx();
    const max = this.maxBufferPx();
    // Ordered so each branch narrows: a given minimum pushes the maximum up, a given
    // maximum pulls the minimum down, and both given are simply sorted.
    if (min !== undefined && max !== undefined) return { min: Math.min(min, max), max: Math.max(min, max) };
    if (min !== undefined) return { min, max: Math.max(min, size * 8) };
    if (max !== undefined) return { min: Math.min(size * 4, max), max };
    return { min: size * 4, max: size * 8 };
  });

  protected readonly resolvedMinBuffer = computed(() => this.buffers().min);
  protected readonly resolvedMaxBuffer = computed(() => this.buffers().max);

  constructor() {
    // The CDK measures the viewport once and then only on a WINDOW resize, so a
    // change of `height` — the box this component draws itself — left the
    // rendered window sized for the old box: grown, a blank band under the last
    // row that no scrolling filled. Re-measured after the render that applied
    // the new height, never on the first one, which the CDK measures itself.
    // A change of orientation swaps the measured axis, so it re-measures too.
    let applied: string | null = null;
    afterRenderEffect(() => {
      const box = `${this.orientation()} ${this.resolvedHeight()}`;
      const viewport = this.viewport();
      if (applied !== null && applied !== box) viewport.checkViewportSize();
      applied = box;
    });

    // After the render, so a new `items` and the range the CDK computed for it
    // are read together.
    const rendered = signal<ListRange | null>(null);
    let subscribed = false;
    const destroyRef = inject(DestroyRef);
    let reported: WrVirtualScrollRange | null = null;
    let nearEndFor: number | null = null;
    afterRenderEffect(() => {
      if (!subscribed) {
        subscribed = true;
        const subscription = this.viewport().renderedRangeStream.subscribe(next => rendered.set(next));
        destroyRef.onDestroy(() => subscription.unsubscribe());
      }
      const total = this.items().length;
      const threshold = this.nearEndThreshold();
      const range = rendered();
      if (!range) return;

      const end = Math.min(range.end, total);
      const next: WrVirtualScrollRange = { start: Math.min(range.start, end), end, total };
      untracked(() => {
        if (reported?.start !== next.start || reported.end !== next.end || reported.total !== next.total) {
          reported = next;
          this.rangeChange.emit(next);
        }
        // A list filled again after it was emptied is a new list, whatever its count.
        if (total === 0) nearEndFor = null;
        if (total > 0 && nearEndFor !== total && end >= total - threshold) {
          nearEndFor = total;
          this.nearEnd.emit(next);
        }
      });
    });
  }

  /** Scroll a specific index into view. Mirrors the CDK API. */
  scrollToIndex(index: number, behavior: ScrollBehavior = 'auto'): void {
    this.viewport().scrollToIndex(index, behavior);
  }

  /** Scroll to a pixel offset. */
  scrollToOffset(offset: number, behavior: ScrollBehavior = 'auto'): void {
    this.viewport().scrollToOffset(offset, behavior);
  }

  /**
   * Re-measure the viewport. CDK already watches the window with its `ViewportRuler`, so
   * this is for a size change it cannot see — the host being resized by a layout the
   * window never noticed, or a parent that was display:none until now.
   */
  checkViewportSize(): void {
    this.viewport().checkViewportSize();
  }
}
