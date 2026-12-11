/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { DOCUMENT, isPlatformBrowser } from '@angular/common';
import { PLATFORM_ID, assertInInjectionContext, effect, inject } from '@angular/core';
import type { CanDeactivateFn } from '@angular/router';

import { WrDialog } from 'ngwr/dialog';

import type { WrUnsavedChanges, WrUnsavedChangesQuestion } from './types';

/**
 * A `canDeactivate` guard that asks before the router leaves a page with
 * unsaved changes.
 *
 * The routed component implements {@link WrUnsavedChanges}. While
 * `wrHasUnsavedChanges()` is `false` the guard lets every navigation through.
 * Once it is `true` the guard asks through `WrDialog.confirm()`: the confirm
 * button leaves, and the cancel button, Escape and the backdrop stay, with the
 * page and what was typed as they were.
 *
 * - **The copy is yours.** ngwr ships none, so `title` is required; the button
 *   labels fall back to the `common.ok` and `common.cancel` catalog keys.
 *   Pass a function to read translations at the moment of asking: it runs in
 *   the guard's injection context.
 * - **One question at a time.** A second navigation while the dialog is open,
 *   Back included, gets the answer of the first: the question stays open,
 *   whatever `closeOnNavigation` says.
 * - **A component without the member leaves freely.** The guard sees its own
 *   route's component only, never a child's: put it on each editor route.
 * - **The router only.** Closing the tab or reloading is the browser's:
 *   see {@link wrWarnBeforeUnload}.
 * - **On the server** nothing can answer, so a page with unsaved changes stays.
 *
 * Lives in `ngwr/dialog/router`, beside the dialog it asks through, so
 * `ngwr/utils/router` does not depend on the dialog.
 *
 * @example
 * ```ts
 * { path: 'orders/:id', component: OrderEditor, canDeactivate: [
 *   wrUnsavedChangesGuard({ title: 'Leave without saving?', confirmLabel: 'Leave', cancelLabel: 'Stay' }),
 * ] }
 * ```
 *
 * @param question - The options of `WrDialog.confirm()`, or a function returning them.
 * @returns The guard, for a route's `canDeactivate`.
 */
export function wrUnsavedChangesGuard(question: WrUnsavedChangesQuestion): CanDeactivateFn<WrUnsavedChanges> {
  let asking: Promise<boolean> | null = null;
  return (component: Partial<WrUnsavedChanges> | null) => {
    if (!component?.wrHasUnsavedChanges?.()) return true;
    // Back moves the URL before the guard can answer, so the question must not
    // close on navigation: its answer decides that Back.
    asking ??= inject(WrDialog)
      .confirm({ ...(typeof question === 'function' ? question() : question), closeOnNavigation: false })
      .finally(() => (asking = null));
    return asking;
  };
}

/**
 * Make the browser ask before the tab is closed, reloaded or sent to another
 * site while `unsaved()` is `true`. The router's guard cannot see those.
 *
 * Call it in the injection context of the page, usually a field initializer or
 * the constructor. `unsaved` is read reactively, as a `computed` would read
 * it: the `beforeunload` listener is attached only while it returns `true`
 * and removed when it turns `false` or the context is destroyed. A page with
 * nothing to lose carries no listener, which keeps it eligible for the
 * browser's back/forward cache.
 *
 * The browser shows its own text and only after the user has interacted with
 * the page. On the server it does nothing.
 *
 * @example
 * ```ts
 * export class OrderEditor implements WrUnsavedChanges {
 *   readonly wrHasUnsavedChanges = computed(() => this.form().dirty());
 *
 *   constructor() {
 *     wrWarnBeforeUnload(this.wrHasUnsavedChanges);
 *   }
 * }
 * ```
 *
 * @param unsaved - Whether there is something to lose. Reads signals.
 */
export function wrWarnBeforeUnload(unsaved: () => boolean): void {
  assertInInjectionContext(wrWarnBeforeUnload);
  const view = isPlatformBrowser(inject(PLATFORM_ID)) ? inject(DOCUMENT).defaultView : null;
  if (!view) return;
  const warn = (event: BeforeUnloadEvent): void => event.preventDefault();
  effect(onCleanup => {
    if (!unsaved()) return;
    view.addEventListener('beforeunload', warn);
    onCleanup(() => view.removeEventListener('beforeunload', warn));
  });
}
