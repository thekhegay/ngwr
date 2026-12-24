/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { isPlatformBrowser } from '@angular/common';
import { Service, PLATFORM_ID, type Signal, computed, inject, signal } from '@angular/core';

import type { WrLoadingState } from '../types';

/**
 * Singleton state machine for a top-of-page progress indicator: a counter of
 * in-flight tasks and a tween between 0 and 1, driven through `start()` /
 * `complete()`.
 *
 * Pair with `<wr-loading-bar>` to render the bar at the top of your shell.
 *
 * It knows nothing about the router on purpose. Naming `Router` here — even
 * `{ optional: true }`, which is byte-for-byte identical to a required inject —
 * put 66.3 kB of `@angular/router` into every app that rendered the bar,
 * two thirds of what `ngwr/loading-bar` cost and 27× the component's own code.
 * Call `provideWrLoadingBarRouter()` from `ngwr/loading-bar/router` to have
 * navigations drive it.
 *
 * @example
 * ```ts
 * // From an HttpInterceptor:
 * const bar = inject(WrLoadingBar);
 * bar.start();
 * return next(req).pipe(finalize(() => bar.complete()));
 * ```
 *
 * @see https://ngwr.dev/reference/services/loading-bar
 */
@Service()
export class WrLoadingBar {
  private readonly isBrowser = isPlatformBrowser(inject(PLATFORM_ID));

  /** Live count of pending "tasks" (manual + router). */
  private readonly count = signal(0);

  /** Tween value `[0, 1]` — the bar's actual width. */
  private readonly progressState = signal(0);
  readonly progress: Signal<number> = this.progressState.asReadonly();

  readonly state: Signal<WrLoadingState> = computed(() => {
    if (this.count() > 0) return 'running';
    return this.progressState() > 0 ? 'completing' : 'idle';
  });

  private timer: ReturnType<typeof setInterval> | null = null;
  private holdTimer: ReturnType<typeof setTimeout> | null = null;

  /** Reserve a slot. The bar starts trickling as long as `count > 0`. */
  start(): void {
    if (this.count() === 0) this.beginTrickle();
    this.count.update(v => v + 1);
  }

  /** Release a slot. When the last one closes, the bar fast-forwards to 100% then resets. */
  complete(): void {
    // Only a call that actually RELEASED something may finish. `Math.max` turns
    // a stray `complete()` into a no-op on the count, but the old code still
    // read the resulting zero as "the last task just ended" and flashed the bar
    // to 100% — reachable from a `finalize` that runs twice, or any
    // `complete()` after a `reset()`.
    if (this.count() === 0) return;
    this.count.update(v => v - 1);
    if (this.count() === 0) this.finish();
  }

  /** Cancel without animating the bar to 100%. Resets immediately. */
  reset(): void {
    this.count.set(0);
    this.stopTrickle();
    this.clearHold();
    this.progressState.set(0);
  }

  // Internals

  private beginTrickle(): void {
    this.stopTrickle();
    this.clearHold();

    // Nothing paints during prerender, so there is nothing to animate. The
    // count still moves — a task really is in flight — but no 150 ms interval
    // is left spinning inside the render worker, and the serialized bar stays
    // at zero width whether or not the task finishes before serialization.
    if (!this.isBrowser) return;

    // Unconditionally, not `if (progress === 0)`. A task that starts inside the
    // 220 ms hold found progress at 1, kept it, and then trickled the WRONG WAY:
    // `p + (0.9 - p) * 0.08` approaches 0.9 from above, so the bar sat at ~99%
    // and crept backwards for the whole task. A redirecting route guard hits
    // that window on every navigation.
    this.progressState.set(0.08);
    this.timer = setInterval(() => {
      const p = this.progressState();
      // Approach 90% asymptotically — we want the user-visible final jump
      // to clearly indicate completion.
      const next = p + (0.9 - p) * 0.08;
      this.progressState.set(next);
    }, 150);
  }

  private stopTrickle(): void {
    if (this.timer === null) return;
    clearInterval(this.timer);
    this.timer = null;
  }

  private clearHold(): void {
    if (this.holdTimer === null) return;
    clearTimeout(this.holdTimer);
    this.holdTimer = null;
  }

  private finish(): void {
    this.stopTrickle();
    this.clearHold();

    // Nothing animates during prerender and nothing will run the reset before
    // the HTML is serialized, so there is no 100% worth holding — go straight
    // to rest and leave the markup clean.
    if (!this.isBrowser) {
      this.progressState.set(0);
      return;
    }

    this.progressState.set(1);
    // Give the bar a moment to render the final 100% width before resetting.
    // The handle is kept so a later cycle's hold is not cut short by this
    // one's leftover timer.
    this.holdTimer = setTimeout(() => {
      this.holdTimer = null;
      if (this.count() === 0) this.progressState.set(0);
    }, 220);
  }
}

export type { WrLoadingState } from '../types';
