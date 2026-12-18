/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty, coerceNumberProperty } from '@angular/cdk/coercion';
import {
  DestroyRef,
  Directive,
  ElementRef,
  Injector,
  Service,
  afterNextRender,
  effect,
  inject,
  input,
  output,
  untracked,
} from '@angular/core';

type ViewCallback = (inView: boolean) => void;

interface Pool {
  readonly observer: IntersectionObserver;
  readonly targets: Map<Element, Set<ViewCallback>>;
}

/**
 * One `IntersectionObserver` per distinct `threshold`, shared by every element
 * watched with it. The observer is created with the first element and
 * disconnected with the last. Browser only: call it from `afterNextRender`.
 */
@Service()
export class WrInViewObserver {
  private readonly pools = new Map<number, Pool>();

  /**
   * Watch `el` and call `callback` on every change with whether at least `threshold`
   * of it shows: `isIntersecting` alone is true for any sliver. Returns the stop function.
   */
  observe(el: Element, threshold: number, callback: ViewCallback): () => void {
    let pool = this.pools.get(threshold);
    if (!pool) {
      const targets = new Map<Element, Set<ViewCallback>>();
      const observer = new IntersectionObserver(
        entries => {
          for (const entry of entries) {
            // A copy: a callback may stop itself while the set is walked.
            // A fully shown host can report a hair under 1 from subpixel rounding;
            // any lower threshold is compared as it is.
            const inView = entry.isIntersecting && entry.intersectionRatio >= (threshold >= 1 ? 0.999 : threshold);
            for (const cb of [...(targets.get(entry.target) ?? [])]) cb(inView);
          }
        },
        { threshold }
      );
      pool = { observer, targets };
      this.pools.set(threshold, pool);
    }

    const { observer, targets } = pool;
    let callbacks = targets.get(el);
    if (!callbacks) {
      callbacks = new Set();
      targets.set(el, callbacks);
      observer.observe(el);
    }
    callbacks.add(callback);

    return () => {
      const set = targets.get(el);
      if (!set?.delete(callback) || set.size) return;
      targets.delete(el);
      observer.unobserve(el);
      if (!targets.size) {
        observer.disconnect();
        if (this.pools.get(threshold) === pool) this.pools.delete(threshold);
      }
    };
  }
}

/**
 * Emits when the host enters or leaves the viewport.
 *
 * `(wrInView)` carries `true` on entering and `false` on leaving, and only on a
 * change: an element that starts out of view emits nothing until it shows up.
 * `wrInViewOnce` stops after the first entry. `wrInViewKey` asks again when its
 * value changes, for a load-more sentinel that stays on screen after a short
 * page. Every instance with the same `wrInViewThreshold` shares one
 * `IntersectionObserver`. Nothing is observed on the server.
 *
 * @example
 * ```html
 * <section (wrInView)="seen.set($event)" [wrInViewThreshold]="0.5"> … </section>
 * <img wrInViewOnce (wrInView)="load()" />
 * <wr-skeleton (wrInView)="$event && loadMore()" [wrInViewKey]="rows().length" />
 * ```
 */
@Directive({ selector: '[wrInView]' })
export class WrInView {
  /** Fires with `true` when the host enters the viewport and `false` when it leaves. */
  readonly wrInView = output<boolean>();

  /**
   * The share of the host, from 0 to 1, that must be visible to count as in view.
   * Read once, when the host first renders. A host taller than the viewport never
   * reaches a threshold of 1.
   */
  readonly wrInViewThreshold = input(0, {
    transform: (value: unknown) => Math.min(1, Math.max(0, coerceNumberProperty(value, 0))),
  });

  /** Stop watching after the first entry. Bare `wrInViewOnce` is on. */
  readonly wrInViewOnce = input(false, { transform: coerceBooleanProperty });

  /**
   * Ask again when this value changes. If the host is in view at that moment,
   * it is measured again after the next render: `(wrInView)` fires `true` once
   * more if it still shows, `false` if the new content pushed it out. A change
   * while the host is out of view does nothing. Bind what grows with each page,
   * such as `rows().length`, on a load-more sentinel.
   *
   * @default undefined
   */
  readonly wrInViewKey = input<unknown>(undefined);

  private readonly el = inject<ElementRef<Element>>(ElementRef);
  private readonly pool = inject(WrInViewObserver);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const injector = inject(Injector);

    let stop: (() => void) | null = null;
    let last = false;
    let again = false;
    let threshold = 0;
    const unwatch = (): void => {
      stop?.();
      stop = null;
    };
    const watch = (): void => {
      stop = this.pool.observe(this.el.nativeElement, threshold, inView => {
        const repeat = again && inView;
        again = false;
        if (inView === last && !repeat) return;
        last = inView;
        this.wrInView.emit(inView);
        if (inView && this.wrInViewOnce()) unwatch();
      });
    };

    afterNextRender(() => {
      if (typeof IntersectionObserver === 'undefined') return;
      threshold = this.wrInViewThreshold();
      watch();
      destroyRef.onDestroy(unwatch);
    });

    let first = true;
    effect(() => {
      this.wrInViewKey();
      if (first) {
        first = false;
        return;
      }
      untracked(() =>
        afterNextRender(
          () => {
            if (!stop || !last) return;
            // A host observed anew is reported once more, with where it is now:
            // `last` may be stale, the observer answers a frame after the render.
            unwatch();
            again = true;
            watch();
          },
          { injector }
        )
      );
    });
  }
}
