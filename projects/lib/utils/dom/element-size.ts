/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { isPlatformBrowser } from '@angular/common';
import { DestroyRef, ElementRef, PLATFORM_ID, type Signal, inject, signal } from '@angular/core';

/** The size {@link wrElementSize} reports: the element's content box, in CSS pixels. */
interface WrElementSize {
  readonly width: number;
  readonly height: number;
}

const UNMEASURED: WrElementSize = { width: 0, height: 0 };

/**
 * The size of an element as a signal that follows it, from one `ResizeObserver`.
 *
 * The size is the content box, as `ResizeObserverEntry.contentRect` gives it:
 * padding and border are not counted, and the numbers are not rounded. It is
 * `0 × 0` until the observer first reports, which is before the first paint,
 * and stays `0 × 0` on the server and where `ResizeObserver` is missing. A
 * report with the same size sets nothing.
 *
 * Call in an injection context: the observer disconnects with it.
 *
 * @example
 * ```ts
 * export class Chart {
 *   private readonly size = wrElementSize(inject(ElementRef));
 *   protected readonly compact = computed(() => this.size().width < 480);
 * }
 * ```
 *
 * @param element - The element to follow, or the `ElementRef` that holds it.
 * @returns A read-only signal of `{ width, height }`.
 *
 * @see https://ngwr.dev/reference/utils/wr-element-size
 */
function wrElementSize(element: ElementRef<Element> | Element): Signal<WrElementSize> {
  const size = signal(UNMEASURED);
  const destroyRef = inject(DestroyRef);
  if (!isPlatformBrowser(inject(PLATFORM_ID)) || typeof ResizeObserver === 'undefined') return size.asReadonly();

  const observer = new ResizeObserver(entries => {
    const rect = entries[entries.length - 1]?.contentRect;
    if (!rect) return;
    const current = size();
    if (current.width !== rect.width || current.height !== rect.height) {
      size.set({ width: rect.width, height: rect.height });
    }
  });
  observer.observe(element instanceof ElementRef ? element.nativeElement : element);
  destroyRef.onDestroy(() => observer.disconnect());
  return size.asReadonly();
}

export { wrElementSize };
export type { WrElementSize };
