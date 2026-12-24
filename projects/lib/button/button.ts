/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { isPlatformBrowser } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  Renderer2,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  PLATFORM_ID,
} from '@angular/core';

import { WrIcon, type WrIconName } from 'ngwr/icon';
import { WrSpinner } from 'ngwr/spinner';
import type { WrColor } from 'ngwr/theme';
import { wrCheckStyles, wrDropServerAttrs, wrMarkServerAttrs } from 'ngwr/utils';

import { WR_BUTTON_GROUP, WR_BUTTON_SIZE } from './tokens';
import type { WrButtonIconPosition, WrButtonShape, WrButtonSize } from './types';

/**
 * Trigger an action. Renders as a `<wr-btn>` element, or attach to a
 * native `<button>` / `<a>` via the `wr-btn` attribute selector.
 *
 * @example
 * ```html
 * <button wr-btn color="primary">Save</button>
 * <a wr-btn color="primary" outlined>Cancel</a>
 * <button wr-btn color="primary" ghost>Skip</button>
 * <wr-btn color="danger" icon="trash">Delete</wr-btn>
 * <wr-btn color="primary" shape="pill">Pill</wr-btn>
 * ```
 *
 * Inside a `<wr-btn-group shape="…">`, the group's shape is enforced on
 * every child — child `[shape]` inputs are ignored so the group reads as
 * one coherent control.
 *
 * **Inside a `<form>`, use the native form.** `<wr-btn>` is a custom element
 * carrying `role="button"`, and no custom element submits a form — the platform
 * submits for `<button>`, `<input type="submit">` and `<input type="image">`
 * and nothing else. That is why there is no `type` input: it would look like it
 * worked. Implicit submission (Enter in a text field) does not reach it either.
 *
 * ```html
 * <button wr-btn type="submit" color="primary">Save</button>
 * ```
 *
 * @see https://ngwr.dev/reference/components/button
 */
@Component({
  selector: 'wr-btn, button[wr-btn], a[wr-btn]',
  templateUrl: './button.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-btn',
    '[class]': 'classes()',
    '[attr.disabled]': 'nativeDisabled()',
    '[attr.aria-busy]': 'loading() ? "true" : null',
    // The role applies ONLY to the `<wr-btn>` element form — see `isCustomHost`.
    // The tab stop and `aria-disabled` apply to it and to `<a wr-btn>`, where
    // `disabled` is just as inert. A native `<button>` already has all of it.
    '[attr.role]': 'hostRole()',
    '[attr.tabindex]': 'hostTabIndex()',
    '[attr.aria-disabled]': 'hostAriaDisabled()',
    '(click)': 'onHostClick()',
    '(keydown)': 'onHostKeydown($event)',
    '(focus)': 'onHostFocus()',
    '(blur)': 'onHostBlur()',
  },
  imports: [WrIcon, WrSpinner],
})
export class WrButton {
  /**
   * Color variant. Omit for the neutral default style.
   *
   * @default null
   */
  readonly color = input<WrColor | null>(null);

  /**
   * Size variant. `null` (default) takes the size a container provides through
   * `WR_BUTTON_SIZE`, such as a sized dialog, and `md` outside one. A size set
   * here always wins.
   *
   * @default null
   */
  readonly size = input<WrButtonSize | null>(null);

  /**
   * Corner treatment — `rounded`, `pill` or `squircle`. `null` (default) falls
   * back to `rounded`. Inside a `<wr-btn-group shape="…">`, the group's shape
   * ALWAYS wins over this input — the group enforces a consistent corner
   * treatment across its members.
   *
   * @default null
   */
  readonly shape = input<WrButtonShape | null>(null);

  /**
   * Icon name to render alongside the label. The icon is hidden while
   * `loading` is `true` so the spinner can take its place.
   *
   * @default null
   */
  readonly icon = input<WrIconName | null>(null);

  /** Position of the icon relative to the label. @default 'start' */
  readonly iconPosition = input<WrButtonIconPosition>('start');

  /** Disable the button. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /** Outlined variant — colored text and border on a transparent background. @default false */
  readonly outlined = input(false, { transform: coerceBooleanProperty });

  /**
   * Ghost variant — no fill and no border at rest, just the label in the button's
   * color; hover and press tint the background. Quieter than `outlined`.
   * @default false
   */
  readonly ghost = input(false, { transform: coerceBooleanProperty });

  /** Stretch the button to fill its parent's width. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /** Show a spinner overlaying the label. Layout is preserved. @default false */
  readonly loading = input(false, { transform: coerceBooleanProperty });

  /**
   * When `loading` is `true` and this is also `true`, pointer events are
   * suppressed and the button reports as disabled to assistive tech.
   *
   * @default true
   */
  readonly disabledWhenLoading = input(true, { transform: coerceBooleanProperty });

  /**
   * Keep the button focusable while it is off, by `disabled` or by `loading`. It
   * is marked `aria-disabled="true"` and never gets the `disabled` attribute, so
   * it keeps its tab stop and the focus it holds. A click, Enter and Space do
   * nothing, on it and on every listener of its own, and it looks disabled,
   * through the `wr-btn--aria-disabled` modifier.
   *
   * For a button that turns off under the user's hands: the arrow of a pager at
   * the last page, a step that reaches its limit. A plain `disabled` there drops
   * the focus to `<body>`.
   *
   * @default false
   */
  readonly focusableWhenDisabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Toggle state. `undefined` (default) is a plain button: no `aria-pressed`, and a
   * click changes nothing. A boolean makes it a toggle button: `aria-pressed`, the
   * `wr-btn--pressed` modifier, and a click flips it (unless the button is disabled
   * or loading). A `model()` takes no attribute transform, so set it as `[pressed]="true"`
   * or two-way as `[(pressed)]="on"`; a bare `pressed` attribute is not a value.
   * Has no effect on an `<a wr-btn>`, which is a link, not a button.
   *
   * @default undefined
   */
  readonly pressed = model<boolean | undefined>(undefined);

  private readonly group = inject(WR_BUTTON_GROUP, { optional: true });

  /**
   * Resolved shape. Inside a `<wr-btn-group>`, the group ALWAYS wins — child
   * `[shape]` is ignored entirely so the group reads as one coherent control.
   * Outside a group, the button's own `[shape]` is used, falling back to
   * `rounded`.
   */
  protected readonly resolvedShape = computed<WrButtonShape>(() =>
    this.group ? (this.group.shape() ?? 'rounded') : (this.shape() ?? 'rounded')
  );

  private readonly containerSize = inject(WR_BUTTON_SIZE, { optional: true });

  protected readonly resolvedSize = computed<WrButtonSize>(() => this.size() ?? this.containerSize?.() ?? 'md');

  private readonly hostEl = inject<ElementRef<HTMLElement>>(ElementRef);

  /**
   * Whether this instance is the `<wr-btn>` ELEMENT rather than the attribute
   * form on a native `<button>` / `<a>`.
   *
   * The element form is documented as first-class and is what the pagination,
   * event-calendar and popconfirm chrome use — but a custom element has no
   * button semantics of its own. It was rendering with no `role`, no
   * `tabindex` and no keyboard activation, so it was invisible to assistive
   * tech and unreachable by Tab. Measured in Chromium against the built site:
   * the whole `wr-pagination` subtree, 26 elements, contained ZERO focusable
   * nodes and sixty Tab presses never entered it. axe cannot see this — an
   * unknown element with no role simply is not an interactive control to it,
   * which is the same blind spot that lets `disabled` pass unnoticed on a
   * custom element.
   */
  private readonly isCustomHost = this.hostEl.nativeElement.tagName === 'WR-BTN';

  /**
   * Whether this instance is on an `<a>`. The `disabled` attribute means nothing
   * there either: a disabled or loading `<a wr-btn href>` kept its tab stop, was
   * announced as an enabled link and followed its `href` on Enter — only the mouse
   * was stopped, by `pointer-events: none`.
   */
  private readonly isAnchorHost = this.hostEl.nativeElement.tagName === 'A';

  private readonly isOff = computed(() => this.disabled() || (this.loading() && this.disabledWhenLoading()));

  /** Off the way `disabled` does it: out of the tab order, with nothing to focus. */
  private readonly isInert = computed(() => this.isOff() && !this.focusableWhenDisabled());

  /** Off and still focusable: `aria-disabled` alone says so, on every host. */
  private readonly isSoftOff = computed(() => this.isOff() && this.focusableWhenDisabled());

  protected readonly nativeDisabled = computed<'' | null>(() => (this.isInert() ? '' : null));

  protected readonly hostRole = computed<'button' | null>(() => (this.isCustomHost ? 'button' : null));

  protected readonly ariaPressed = computed<'true' | 'false' | null>(() => {
    const pressed = this.pressed();
    if (this.isAnchorHost || pressed === undefined) return null;
    return pressed ? 'true' : 'false';
  });

  protected onHostClick(): void {
    if (this.isAnchorHost || this.pressed() === undefined || this.isOff()) return;
    this.pressed.update(value => !value);
  }

  /**
   * Out of the tab order while off — `disabled` is inert on a custom element and on
   * an `<a>`. The element form drops its stop; a link has one of its own, which `-1`
   * takes away.
   */
  protected readonly hostTabIndex = computed<'0' | '-1' | null>(() => {
    if (this.isCustomHost) return this.isInert() ? null : '0';
    return this.isAnchorHost && this.isInert() ? '-1' : null;
  });

  protected readonly hostAriaDisabled = computed<'true' | null>(() =>
    this.isSoftOff() || ((this.isCustomHost || this.isAnchorHost) && this.isOff()) ? 'true' : null
  );

  /**
   * Enter and Space activate a button. A native one does this for free; a
   * custom element does not, so without this the element form could be focused
   * (once it had a tabindex) and still not be operable.
   *
   * `preventDefault` on Space is not optional — it scrolls the page otherwise.
   * The pointer path needs no guard here: `.wr-btn[disabled]` already sets
   * `pointer-events: none`.
   */
  protected onHostKeydown(event: KeyboardEvent): void {
    // A link activates on Enter, which out of the tab order it can still receive
    // from a script or a screen reader's focus.
    if (this.isAnchorHost && this.isOff() && event.key === 'Enter') {
      event.preventDefault();
      return;
    }
    if (!this.isCustomHost) return;
    if (event.key !== 'Enter' && event.key !== ' ') return;

    event.preventDefault();
    if (this.isOff()) return;
    this.hostEl.nativeElement.click();
  }

  /**
   * A disabled `<a wr-btn>` activates nothing: no navigation, and no other click
   * listener on it — the `(click)` of the template and a `routerLink` included,
   * the same silence a disabled `<button>` keeps. The pointer never gets here past
   * `pointer-events: none`; a screen reader's activation and `.click()` do.
   *
   * A CAPTURE listener, because a host listener is registered after the
   * template's own `(click)` on the same element and could not stop it; at the
   * target, capture listeners run first.
   *
   * The same holds for any host under `focusableWhenDisabled`, which has no
   * `disabled` attribute to stop a click for it.
   */
  private readonly onAnchorClick = (event: MouseEvent): void => {
    if (!this.isOff()) return;
    event.preventDefault();
    event.stopImmediatePropagation();
  };

  private readonly injector = inject(Injector);

  /**
   * Whether this button is the one the caret was on, so it can be handed back
   * the focus that goes missing while it is off.
   *
   * A control that becomes `disabled` while focused stops being a focusable
   * area, and the browser runs the unfocusing steps: nothing else is nominated,
   * so the caret lands on `<body>`. With `disabledWhenLoading` on by default
   * that happens on EVERY async button — a keyboard user presses Enter on
   * "Save" and the next Tab restarts from the top of the document, while a
   * screen-reader user is told neither that the wait began nor that it ended,
   * because the element they were on has left the a11y tree. The `<wr-btn>`
   * element form loses its `tabindex` instead of gaining `disabled` and is
   * unfocused for the same reason.
   *
   * Deliberately NOT keyed on reading `activeElement` when `isOff()` flips: an
   * effect in this component's own view runs AFTER the parent has applied this
   * directive's host bindings, so by then the attribute has landed and the
   * browser has already moved the caret — the read would answer `<body>` on
   * every real browser and the button on jsdom, which is the worst of both.
   *
   * The flag is written by the focus listeners instead, and a `blur` fired
   * WHILE off keeps it set rather than clearing it: that blur is the browser
   * taking the caret away, not the user leaving. A browser that fires no blur
   * on disable at all is covered too — the flag simply stays as `focus` left it,
   * and the `<body>` test below is what decides whether the focus is orphaned.
   */
  private hadFocus = false;

  /** @internal Host `focus` — see `hadFocus`. */
  protected onHostFocus(): void {
    this.hadFocus = true;
  }

  /** @internal Host `blur` — see `hadFocus`. */
  protected onHostBlur(): void {
    this.hadFocus = this.isOff();
  }

  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('button');
    const renderer = inject(Renderer2);
    const destroyRef = inject(DestroyRef);
    const silence = (): (() => void) =>
      renderer.listen(this.hostEl.nativeElement, 'click', this.onAnchorClick, { capture: true });
    if (this.isAnchorHost) {
      destroyRef.onDestroy(silence());
    } else {
      // Only a button that opts in pays for the listener, and only from then on.
      let stop: (() => void) | null = null;
      effect(() => {
        if (this.focusableWhenDisabled()) stop ??= silence();
      });
      destroyRef.onDestroy(() => stop?.());
    }

    // Not a host binding: that would strip an `[attr.aria-pressed]` a consumer
    // writes on a plain button. Only toggle mode touches the attribute.
    let wrotePressed = false;
    let consumerPressed: string | null = null;
    const isBrowser = isPlatformBrowser(inject(PLATFORM_ID));
    let first = true;
    effect(() => {
      const pressed = this.ariaPressed();
      const el = this.hostEl.nativeElement;
      if (first && isBrowser) wrDropServerAttrs(el, ['aria-pressed']);
      first = false;
      if (pressed !== null) {
        if (!wrotePressed) consumerPressed = el.getAttribute('aria-pressed');
        if (!isBrowser) wrMarkServerAttrs(el, ['aria-pressed']);
        renderer.setAttribute(el, 'aria-pressed', pressed);
        wrotePressed = true;
      } else if (wrotePressed) {
        if (consumerPressed === null) renderer.removeAttribute(el, 'aria-pressed');
        else renderer.setAttribute(el, 'aria-pressed', consumerPressed);
        wrotePressed = false;
      }
    });

    effect(() => {
      if (this.isOff()) return;
      if (!this.hadFocus) return;
      const el = this.hostEl.nativeElement;

      // Deferred: the host binding that drops `disabled` (or restores the
      // `tabindex`) has not necessarily run yet, and `focus()` on a still
      // disabled element is a silent no-op — the exact failure this is here to
      // fix.
      afterNextRender(
        () => {
          if (!this.hadFocus || this.isOff()) return;
          const doc = el.ownerDocument;
          const active = doc?.activeElement ?? null;
          // Still ours — nothing was ever taken away, so keep the flag for the
          // cycle that does take it.
          if (active === el) return;
          // Someone else owns the caret now: a user who tabbed on while the
          // request was in flight must not be yanked back to a button they have
          // finished with.
          this.hadFocus = false;
          if (active && doc && active !== doc.body) return;
          el.focus();
        },
        { injector: this.injector }
      );
    });
  }

  protected readonly classes = computed(() => {
    const parts: string[] = [];

    const color = this.color();
    if (color) parts.push(`wr-btn--${color}`);

    const size = this.resolvedSize();
    if (size !== 'md') parts.push(`wr-btn--${size}`);

    const shape = this.resolvedShape();
    if (shape !== 'rounded') parts.push(`wr-btn--${shape}`);

    if (this.outlined()) parts.push('wr-btn--outlined');
    if (this.ghost()) parts.push('wr-btn--ghost');
    if (this.block()) parts.push('wr-btn--block');
    if (this.loading()) parts.push('wr-btn--loading');
    if (this.ariaPressed() === 'true') parts.push('wr-btn--pressed');
    if (this.isSoftOff()) parts.push('wr-btn--aria-disabled');

    const hasAdornment = !!this.icon() || this.loading();
    if (hasAdornment) parts.push(`wr-btn--icon-${this.iconPosition()}`);

    return parts.join(' ');
  });
}
