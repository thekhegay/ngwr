/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { FocusMonitor } from '@angular/cdk/a11y';
import { DestroyRef, type Injector, PLATFORM_ID, afterNextRender } from '@angular/core';

let lastRestored: WeakRef<HTMLElement> | null = null;

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  'audio[controls]',
  'video[controls]',
  '[contenteditable]:not([contenteditable="false"])',
  '[tabindex]:not([tabindex="-1"])',
].join(',');

/**
 * Is `el` rendered? A layout test, not a style one: `getClientRects()` is empty
 * for `display: none` on the element OR on any ancestor, and non-empty for
 * everything that has a box — `position: fixed` included.
 *
 * It used to be `offsetParent !== null`, which is almost the same test and
 * wrong in one direction that matters here: a `position: fixed` element has no
 * offset parent at all, so every control inside a fixed panel — the one shape a
 * focus trap is most often wrapped around — was dropped as if it were hidden.
 *
 * `visibility: hidden` keeps its box, so it needs its own read. It is checked
 * second because it is the expensive one, and `getClientRects()` already
 * rejects the common case.
 *
 * An `inert` subtree keeps its boxes too, and refuses focus: the body of a closed
 * `wr-collapse` is one.
 */
function isRendered(el: HTMLElement): boolean {
  if (el.getClientRects().length === 0 || el.closest('[inert]')) return false;
  return el.ownerDocument.defaultView?.getComputedStyle(el).visibility !== 'hidden';
}

const INVALID_CONTROL = '[aria-invalid="true"]';
const INVALID_SELECTOR = `${INVALID_CONTROL}, .wr-form-field--invalid`;

/**
 * Dispatched on a mark that cannot take focus. A container that hides it opens
 * itself and cancels the event.
 */
const REVEAL_EVENT = 'wr-reveal';

/** How long to wait for a section that opens with a transition. */
const SETTLE_LIMIT_MS = 500;

/**
 * The first invalid control that can take focus, or `'revealing'` when a container
 * is opening for an earlier one. `asked` holds the marks already announced, and
 * is left out when nothing is to be opened.
 */
function findFirstInvalid(root: HTMLElement, asked?: Set<Element>): HTMLElement | 'revealing' | undefined {
  for (const mark of root.querySelectorAll<HTMLElement>(INVALID_SELECTOR)) {
    // An invalid field whose control carries the mark itself is reached through
    // the control, the next match, and not through whatever its label holds.
    if (!mark.matches(INVALID_CONTROL) && mark.querySelector(INVALID_CONTROL)) continue;
    const reachable = wrGetFocusableElements(mark);
    const target =
      mark.matches(FOCUSABLE_SELECTOR) && isRendered(mark) ? mark : reachable.find(el => wrIsTabStop(el, reachable));
    if (target) return target;
    if (!asked || asked.has(mark)) continue;
    asked.add(mark);
    if (!mark.dispatchEvent(new CustomEvent(REVEAL_EVENT, { bubbles: true, cancelable: true }))) return 'revealing';
  }
  return undefined;
}

/** Resolves once the transitions around `el`, up to `root`, are over. */
function settled(el: Element, root: Element): Promise<unknown> {
  const running: Promise<unknown>[] = [];
  for (let node: Element | null = el; node && node !== root.parentElement; node = node.parentElement) {
    for (const animation of node.getAnimations?.() ?? []) {
      if (animation.effect?.getComputedTiming().endTime !== Infinity) running.push(animation.finished);
    }
  }
  if (running.length === 0) return Promise.resolve();
  // A background tab pauses a transition, which would leave this pending.
  return Promise.race([Promise.allSettled(running), new Promise(resolve => setTimeout(resolve, SETTLE_LIMIT_MS))]);
}

/**
 * Can Tab land on `el`? A negative `tabindex` cannot, and a radio only when it
 * is its group's one stop: the checked one, or the first enabled one while
 * nothing is checked. The browser applies that rule itself, so no `tabindex`
 * is written down to read. `reachable` is the focusable set the group is read
 * from, as `wrGetFocusableElements` returns it.
 *
 * @internal
 */
export function wrIsTabStop(el: HTMLElement, reachable: readonly HTMLElement[]): boolean {
  // An explicit negative `tabindex` is out of the Tab order; an editing host
  // with none reads `tabIndex` -1 and still is in.
  if (Number(el.getAttribute('tabindex') ?? 0) < 0) return false;
  if (!(el instanceof HTMLInputElement) || el.type !== 'radio' || !el.name) return true;
  // Only the radios that could take focus decide: a hidden first one must not
  // stand in for the visible one after it.
  const group = reachable.filter(
    (radio): radio is HTMLInputElement =>
      radio instanceof HTMLInputElement &&
      radio.type === 'radio' &&
      radio.name === el.name &&
      radio.form === el.form &&
      !radio.matches(':disabled') &&
      Number(radio.getAttribute('tabindex') ?? 0) >= 0
  );
  return el === (group.find(radio => radio.checked) ?? group[0]);
}

/**
 * Return every focusable descendant of `root`, in DOM ORDER — not in tab order.
 * A positive `tabindex` is not reordered, because a trap that honoured it would
 * disagree with the browser about what Tab does for everything outside the trap;
 * APG says not to use positive values at all.
 *
 * Elements with no box and those in an `inert` subtree are dropped (see `isRendered`), except the one that
 * currently has focus: a trap must still be able to find where it is standing,
 * and an element can be focused and then hidden by the same interaction.
 * A disabled control is dropped too, a button in a disabled `<fieldset>` among them.
 */
export function wrGetFocusableElements(root: HTMLElement): readonly HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    el => !el.matches(':disabled') && (isRendered(el) || el === document.activeElement)
  );
}

/**
 * Trap Tab navigation inside `root` for a keyboard event — call from a
 * `keydown` handler. Cycles focus from first ↔ last focusable element, and from the container itself
 * into either end.
 * Returns `true` when focus was redirected (event was handled).
 */
export function wrTrapFocus(root: HTMLElement, event: KeyboardEvent): boolean {
  if (event.key !== 'Tab') return false;
  const focusable = wrGetFocusableElements(root);
  const active = document.activeElement as HTMLElement | null;
  if (focusable.length === 0) {
    // Nothing to move to: Tab from the container itself would leave the trap.
    if (active !== root) return false;
    event.preventDefault();
    return true;
  }

  const first = focusable[0];
  const last = focusable[focusable.length - 1];

  // Focus on the container itself (a `tabindex="-1"` panel) sits before the first
  // element, so Shift+Tab from there would leave the trap.
  if (event.shiftKey && (active === first || active === root)) {
    event.preventDefault();
    last.focus();
    return true;
  }
  if (!event.shiftKey && (active === last || active === root)) {
    event.preventDefault();
    first.focus();
    return true;
  }
  return false;
}

/**
 * Record `el` as the element a closing transient overlay (a menu, a popconfirm)
 * gives focus back to, for an overlay it opened that closes later. Called by
 * `wrRestoreFocus` itself, and by an overlay that closed without restoring
 * because focus had already moved on.
 */
export function wrNoteFocusReturn(el: HTMLElement): void {
  lastRestored = new WeakRef(el);
}

/**
 * Hand focus back to `el` after something closed, as a PROGRAMMATIC focus.
 *
 * A plain `el.focus()` after Escape reads to the CDK `FocusMonitor` as keyboard
 * focus, because the last input was a key, and anything that reacts to keyboard
 * origin (a tooltip on the trigger) then treats the restore as the user tabbing
 * there. `focusVia(el, 'program')` reports the truth. Without a monitor it is a
 * plain `focus()`.
 *
 * An `el` that left the document (a menu item or a confirm button that opened a
 * dialog and was torn down first) is replaced by the element the previous
 * restore handed focus to: the trigger of the transient overlay that held `el`.
 */
export function wrRestoreFocus(el: HTMLElement, monitor?: FocusMonitor | null): void {
  const fallback = lastRestored?.deref();
  const target = !el.isConnected && fallback?.isConnected ? fallback : el;
  wrNoteFocusReturn(target);
  const focus = (): void => (monitor ? monitor.focusVia(target, 'program') : target.focus());
  focus();
  // A region with no tabindex (a menu's trigger `<div>`) refuses focus: lend it
  // `tabindex="-1"` until it blurs, so the consumer's DOM stays as they wrote it.
  if (target.ownerDocument.activeElement === target || target.hasAttribute('tabindex')) return;
  target.setAttribute('tabindex', '-1');
  focus();
  target.addEventListener('blur', () => target.removeAttribute('tabindex'), { once: true });
}

/** Options of {@link wrFocusFirstInvalid}. */
export interface WrFocusFirstInvalidOptions {
  /**
   * Wait for the next render before looking. Pass it when the call follows
   * `submit()` or `markAllAsTouched()` in the same handler: the marks are drawn
   * by the render that comes after.
   */
  readonly injector?: Injector;
  /**
   * Passed to `scrollIntoView`, over `{ block: 'center', behavior: 'smooth' }`.
   * `false` leaves the scroll to the browser's own focus behaviour.
   */
  readonly scroll?: ScrollIntoViewOptions | false;
  /**
   * Open what hides an invalid field, then focus it: a closed `wr-collapse`, a
   * `wr-tabs` panel kept by `keepMounted`, a `wr-step` the stepper's header could
   * open. Needs `injector`. A field in a tab that was never opened is not in the
   * page, so it is not found. A container of your own can listen for the
   * cancelable, bubbling `wr-reveal` DOM event, open, and call `preventDefault()`.
   * @default false
   */
  readonly reveal?: boolean;
}

/**
 * Focus the first invalid control inside `root` and scroll its field into view,
 * for a submit that was refused. Resolves to whether there was one.
 *
 * Invalid is what ngwr draws: an element with `aria-invalid="true"`, or a
 * `<wr-form-field>` showing an error. A mark on a group (`wr-radio-group`,
 * `wr-segmented`) leads to the first control inside it. Disabled, hidden and
 * `inert` controls are skipped, unless `reveal` opens what holds them.
 *
 * The marks exist only once the fields are touched and rendered, so the order
 * is: `submit()` or `markAllAsTouched()`, then this call with an `injector`,
 * which waits for the next render. Without one it looks at once.
 *
 * A plain `<form>` with Signal Forms needs `novalidate` (`[formRoot]` sets it):
 * the browser otherwise stops the submit itself, before any handler runs.
 *
 * Scrolling is smooth unless the user asked for reduced motion. On the server
 * it does nothing and resolves to `false`.
 *
 * @example
 * ```ts
 * private readonly injector = inject(Injector);
 * private readonly formEl = viewChild.required<ElementRef<HTMLElement>>('formEl');
 *
 * protected async save(): Promise<void> {
 *   const sent = await submit(this.form, async () => this.api.save(this.model()));
 *   if (!sent) void wrFocusFirstInvalid(this.formEl().nativeElement, { injector: this.injector });
 * }
 * ```
 */
export function wrFocusFirstInvalid(root: HTMLElement, options: WrFocusFirstInvalidOptions = {}): Promise<boolean> {
  const { injector, scroll, reveal } = options;
  if (typeof document === 'undefined' || (injector && injector.get(PLATFORM_ID) !== 'browser')) {
    return Promise.resolve(false);
  }

  const focus = (target: HTMLElement): void => {
    target.focus({ preventScroll: scroll !== false });
    if (scroll !== false) {
      const reduced = target.ownerDocument.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
      (target.closest<HTMLElement>('.wr-form-field') ?? target).scrollIntoView?.({
        block: 'center',
        behavior: 'smooth',
        ...scroll,
        ...(reduced ? { behavior: 'instant' } : null),
      });
    }
  };

  if (!injector) {
    const found = findFirstInvalid(root);
    if (typeof found !== 'object') return Promise.resolve(false);
    focus(found);
    return Promise.resolve(true);
  }

  const asked = reveal ? new Set<Element>() : undefined;
  return new Promise(resolve => {
    // A destroyed injector drops the render hook, which would leave the promise pending.
    const unregister = injector.get(DestroyRef).onDestroy(() => resolve(false));
    let opened = false;
    const look = (): void => {
      afterNextRender(
        () => {
          const found = findFirstInvalid(root, asked);
          if (found === 'revealing') {
            opened = true;
            look();
            return;
          }
          const finish = (): void => {
            unregister();
            if (found) focus(found);
            resolve(!!found);
          };
          if (found && opened) void settled(found, root).then(finish);
          else finish();
        },
        { injector }
      );
    };
    look();
  });
}
