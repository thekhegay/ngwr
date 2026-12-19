/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Signal, assertInInjectionContext, computed, untracked } from '@angular/core';

import { createParam } from './query-param';
import type { WrQueryParamSpec, WrQueryParamsOptions, WrQueryParamsValue } from './types';

/** The signal of a {@link wrQueryParams} group. */
export type WrQueryParamsRef<S extends Readonly<Record<string, WrQueryParamSpec>>> = Signal<WrQueryParamsValue<S>> & {
  /** Writes the given keys; the rest keep their value. One navigation carries the whole patch. */
  readonly patch: (partial: Partial<WrQueryParamsValue<S>>) => void;
};

/**
 * Several query parameters as one object: a filter bar in the address.
 *
 * ```ts
 * readonly filters = wrQueryParams(
 *   {
 *     q: {},
 *     status: { oneOf: ['all', 'open', 'done'], default: 'all' },
 *     page: { integer: true, min: 1 },
 *   },
 *   { resets: ['page'] }
 * );
 *
 * this.filters().status; // 'all' | 'open' | 'done'
 * this.filters.patch({ status: 'open' }); // also sets `page` back to 1
 * ```
 *
 * - **Each key** takes the options `wrQueryParam` takes, presets included, and
 *   reads and writes its own parameter the same way: absent reads as
 *   `default`, writing `default` removes it.
 * - **`patch`** writes the keys it names in one navigation. Other parameters of
 *   the address, and the fragment, survive it.
 * - **`resets`** lists keys set back to their default when a `patch` changes a
 *   key outside the list and does not name them itself.
 * - **`replaceUrl`** applies to every key that does not set its own.
 *
 * Needs an injection context. Lives in `ngwr/utils/router`.
 *
 * @param params - The options of each key, as `wrQueryParam` takes them.
 * @param options - `replaceUrl` and `resets`.
 * @returns A signal of the whole object, with `patch`.
 */
export function wrQueryParams<const S extends Readonly<Record<string, WrQueryParamSpec>>>(
  params: S,
  options: WrQueryParamsOptions<Extract<keyof S, string>> = {}
): WrQueryParamsRef<S> {
  assertInInjectionContext(wrQueryParams);
  const keys = Object.keys(params);
  const resets = new Set<string>(options.resets ?? []);
  const handles = new Map(
    keys.map(key => {
      const spec = params[key];
      return [
        key,
        createParam(key, { ...spec, replaceUrl: spec.replaceUrl ?? options.replaceUrl } as WrQueryParamSpec),
      ];
    })
  );

  const value = computed(() => Object.fromEntries(keys.map(key => [key, handles.get(key)!.sig()])));

  const patch = (partial: Partial<WrQueryParamsValue<S>>): void => {
    const named = Object.entries(partial as Record<string, unknown>).filter(([key]) => handles.has(key));
    const changed = named.some(([key, next]) => {
      if (resets.has(key)) return false;
      const handle = handles.get(key)!;
      return handle.encode(next) !== handle.encode(untracked(handle.sig));
    });
    for (const [key, next] of named) handles.get(key)!.sig.set(next);
    if (!changed) return;
    for (const key of resets) {
      if (!named.some(([name]) => name === key)) handles.get(key)?.sig.set(handles.get(key)!.fallback);
    }
  };

  return Object.assign(value, { patch }) as unknown as WrQueryParamsRef<S>;
}
