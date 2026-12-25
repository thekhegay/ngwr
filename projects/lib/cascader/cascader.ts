/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Directionality } from '@angular/cdk/bidi';
import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { type OverlayRef, ScrollStrategyOptions } from '@angular/cdk/overlay';
import { TemplatePortal } from '@angular/cdk/portal';
import { NgTemplateOutlet } from '@angular/common';
import {
  Component,
  DestroyRef,
  ElementRef,
  Injector,
  TemplateRef,
  ViewContainerRef,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import type { FormValueControl } from '@angular/forms/signals';

import { useFormFieldAria } from 'ngwr/form';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WR_OVERLAY, WrOutsideClick, wrFollowDirection } from 'ngwr/overlay';
import { WrPlatform } from 'ngwr/platform';
import { WR_LIVE_LOCALE, wrIsPrintableKey, wrToClassList, wrTypeahead, type WrClassInput } from 'ngwr/utils';

import type { WrCascaderOption } from './types';

let panelUid = 0;

/** Narrower than this, the columns have no room to stand side by side. */
const NARROW = '(max-width: 39.99rem)';

/**
 * Whether a keydown is a Tab that takes focus out of the open panel. The pane
 * lives in the overlay container at the end of `<body>`, so the browser's own Tab
 * out of it went to `<body>` — the top of the page — with the panel left standing.
 * The caller focuses the trigger synchronously and does NOT `preventDefault`, so
 * the browser's Tab carries on from there to the trigger's real neighbour — the
 * move `wr-dropdown` makes for its menu.
 *
 * Every Tab inside the pane leaves it, in either direction: the panel holds ONE
 * tab stop (the roving one, see `tabStop`), so there is nowhere else inside it for
 * Tab to go. Asking "is there a later stop" instead would also answer wrongly for
 * the moment between an arrow key moving focus and the render that moves the
 * `tabindex="0"` after it.
 */
function tabLeavesPane(pane: HTMLElement, event: KeyboardEvent): boolean {
  if (event.key !== 'Tab' || event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey) return false;
  const active = pane.ownerDocument.activeElement;
  return !!active && pane.contains(active);
}

/**
 * Multi-level select — drills down through hierarchical categories
 * (e.g. country → state → city). Each level renders as a column; clicks
 * advance to the next column. Selecting a leaf (no children) commits
 * the full path. On a viewport narrower than 40rem the panel shows one level
 * at a time, under a button that goes back to the parent.
 *
 * A signal-forms native control: it implements `FormValueControl<unknown>`,
 * so `[formField]` binds straight to its `value` model — no
 * `ControlValueAccessor` in between. `[(value)]` works standalone. The value
 * is the path through the tree (an array from root to leaf).
 *
 * @example
 * ```html
 * <!-- signal forms -->
 * <wr-cascader [options]="locations" [formField]="form.path" placeholder="Pick a location" />
 *
 * <!-- standalone two-way binding -->
 * <wr-cascader [options]="locations" [(value)]="path" placeholder="Pick a location" />
 * ```
 *
 * ```ts
 * locations: WrCascaderOption[] = [
 *   {
 *     value: 'us', label: 'United States', children: [
 *       { value: 'ny', label: 'New York', children: [
 *         { value: 'nyc', label: 'NYC' },
 *         { value: 'buf', label: 'Buffalo' },
 *       ] },
 *     ],
 *   },
 * ];
 * ```
 *
 * @see https://ngwr.dev/reference/components/cascader
 */
export type WrCascaderSize = 'sm' | 'md' | 'lg';

@Component({
  selector: 'wr-cascader',
  templateUrl: './cascader.html',
  styleUrl: './cascader.scss',
  imports: [NgTemplateOutlet],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-cascader', '[class]': 'classes()' },
})
export class WrCascader<T = string> implements FormValueControl<unknown> {
  /** Accessible name. Falls back to `select.clearSelection`, then `'Clear selection'`. */
  readonly clearLabel = input<string | null>(null);

  protected readonly resolvedClearLabel = useI18nText(this.clearLabel, 'select.clearSelection', 'Clear selection');

  protected readonly resolvedNoOptions = useI18nText(signal<string | null>(null), 'select.empty', 'No options');

  /** Root-level options. Each may have `children` for deeper levels. */
  readonly options = input.required<readonly WrCascaderOption<T>[]>();

  /** Placeholder shown when no path is selected. @default '' */
  readonly placeholder = input<string>('');

  /**
   * Accessible name of the trigger. Falls back to the placeholder, then to
   * `select.label` — a `role="combobox"` with nothing selected and no
   * placeholder otherwise has no name at all.
   */
  readonly ariaLabel = input<string | null>(null);

  private readonly labelText = useI18nText(this.ariaLabel, 'select.label', 'Select');
  protected readonly resolvedAriaLabel = computed(() => {
    // Not `??`: an empty placeholder must fall through to the catalog string.
    const explicit = this.ariaLabel();
    if (explicit) return explicit;
    const placeholder = this.placeholder();
    return placeholder ? placeholder : this.labelText();
  });

  /**
   * Disable the cascader. Bound automatically from the field's disabled state
   * when used with `[formField]`.
   *
   * @default false
   */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse changes while the trigger stays focusable and the path still submits.
   * Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * The panel is where every edit happens, so a read-only cascader simply does
   * not open — there is nothing to browse that is not already on the trigger —
   * and the clear button goes away with it. Mirrored as `aria-readonly`, which
   * role `combobox` supports.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /** The surrounding `<wr-form-field>`'s error state. @internal */
  protected readonly fieldAria = useFormFieldAria();

  /**
   * The field's own label, when it renders one — `null` otherwise, and `null`
   * when `[ariaLabel]` was set deliberately.
   *
   * `aria-label` outranks a `<label for>` in the accname order, so without this
   * a cascader inside `<wr-form-field label="Region">` announced its
   * PLACEHOLDER, or the generic `select.label` default, and the visible label
   * reached nobody. Nothing catches it: the control has a name, so axe is
   * satisfied, and the name is plausible, so a reader is too — it fails WCAG
   * 2.5.3, where the visible label has to be IN the accessible name. Same call
   * `wr-rating` and `wr-knob` already make.
   */
  protected readonly labelledBy = computed(() => (this.ariaLabel() ? null : this.fieldAria.labelledBy()));

  /** `null` once `aria-labelledby` is carrying the name — see {@link labelledBy}. */
  protected readonly nameLabel = computed(() => (this.labelledBy() ? null : this.resolvedAriaLabel()));

  /** Control size — shares the `--wr-control-*` contract. @default 'md' */
  readonly size = input<WrCascaderSize>('md');

  /** Stretch the cascader to fill its parent's width. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /** Pill-shaped corners on the trigger. @default false */
  readonly rounded = input(false, { transform: coerceBooleanProperty });

  /** Show a clear-all (×) button on the trigger when a path is selected. @default true */
  readonly clearable = input(true, { transform: coerceBooleanProperty });

  /**
   * Allow selecting non-leaf (parent) nodes. When `false`, only leaves
   * (nodes without children) commit a selection. @default false
   */
  readonly changeOnSelect = input(false, { transform: coerceBooleanProperty });

  /** Separator between labels in the trigger display. @default '/' */
  readonly separator = input<string>('/');

  /**
   * Focus the selected option, or the first one, when the panel opens. Off,
   * focus stays on the trigger: ArrowDown, ArrowUp or Tab there move into the
   * panel, and a letter jumps to the option it starts.
   *
   * @default false
   */
  readonly autoFocus = input(false, { transform: coerceBooleanProperty });

  /**
   * Extra CSS classes for the column panel's overlay pane.
   *
   * The pane is appended to the overlay container, not to this component, so
   * nothing in the consumer's own template encloses it and no descendant rule
   * written around the trigger can reach it. This input is the only per-instance
   * handle on it. A space-separated string works as well as an array.
   */
  readonly panelClass = input<WrClassInput>(null);

  /**
   * Committed selection path (full array from root to leaf). Bound by
   * `[formField]`, or two-way via `[(value)]`.
   */
  readonly value = model<unknown>([]);

  /** Emitted on blur / commit so a bound field can mark itself touched. */
  readonly touch = output<void>();

  /** Fires after the panel opens. */
  readonly opened = output<void>();

  /** Fires after the panel closes. */
  readonly closed = output<void>();

  /** Committed selection path (full T[] from root to leaf). @internal */
  protected readonly path = signal<readonly T[]>([]);

  /** Currently-expanded column path — drives which columns the panel shows. @internal */
  protected readonly activePath = signal<readonly T[]>([]);

  private readonly openState = signal(false);

  /** Whether the panel is open. Read-only: `open()` and `close()` change it. */
  readonly isOpen = this.openState.asReadonly();

  /**
   * The option the user last moved to inside the open panel — `null` until they
   * move, and again on every open. Written by an option's `focus` event, so
   * whatever moved the caret (an arrow, a click, a harness, a type-ahead letter)
   * moves the tab stop with it.
   */
  private readonly cursor = signal<{ readonly col: number; readonly value: T } | null>(null);

  /**
   * The panel's ONE tab stop, as in the APG tree pattern: the option the user
   * moved to, else the selected path's leaf, else the first enabled root. Every
   * other option carries `tabindex="-1"` and is reached with the arrows, so a
   * deep tree is one Tab to enter and one to leave instead of a stop per option.
   *
   * Validated against what is ON SCREEN rather than trusted: choosing a sibling
   * prunes the deeper columns, and a value written from outside replaces the
   * path, so a remembered position can name an option that is gone. A disabled
   * option is never the stop — `focus()` would land on a choice nobody can make.
   * When the leaf itself is not on screen or is disabled, the deepest ancestor on
   * the path that is takes its place.
   */
  protected readonly tabStop = computed<{ readonly col: number; readonly value: T } | null>(() => {
    const cols = this.columns();
    const enabledAt = (col: number, value: T): boolean => !!cols[col]?.some(o => o.value === value && !o.disabled);

    const at = this.cursor();
    if (at && at.col >= this.firstShown() && enabledAt(at.col, at.value)) return at;

    const path = this.path();
    const active = this.activePath();
    const from = this.firstShown();
    for (let col = Math.min(path.length, cols.length) - 1; col >= from; col--) {
      // Column `col` lists the children of the ACTIVE path above it, so the path's
      // node at that depth is on screen only while the two agree that far down.
      if (!this.pathsEqual(path.slice(0, col), active.slice(0, col))) continue;
      if (enabledAt(col, path[col])) return { col, value: path[col] };
    }

    const first = cols[from]?.find(o => !o.disabled);
    return first ? { col: from, value: first.value } : null;
  });

  private readonly liveLocale = inject(WR_LIVE_LOCALE, { optional: true });
  /** Letters typed in quick succession, for type-ahead. */
  private readonly typeahead = wrTypeahead({ locale: () => this.liveLocale?.() });

  /** Panel id used by the trigger's `aria-controls`. */
  protected readonly panelId = `wr-cascader-panel-${++panelUid}`;

  /**
   * Columns visible in the panel. Each column shows the children of the
   * preceding activePath entry. Column 0 = root options. The last
   * column is whatever the deepest active node's children resolve to —
   * we only render a column when there are children to show.
   */
  protected readonly columns = computed<readonly (readonly WrCascaderOption<T>[])[]>(() => {
    const cols: (readonly WrCascaderOption<T>[])[] = [this.options()];
    const trail = this.activePath();
    let list: readonly WrCascaderOption<T>[] = this.options();
    for (const v of trail) {
      const node = list.find(o => o.value === v);
      if (!node?.children?.length) break;
      cols.push(node.children);
      list = node.children;
    }
    return cols;
  });

  private readonly narrow = inject(WrPlatform).media(NARROW);

  /** Whether the panel draws the deepest open level alone. */
  protected readonly drilled = computed(() => this.narrow() && this.columns().length > 1);

  /** Index of the first column the panel draws. */
  protected readonly firstShown = computed(() => (this.drilled() ? this.columns().length - 1 : 0));

  /** Label of the option whose children a drilled panel shows. */
  protected readonly parentLabel = computed(() => {
    const level = this.firstShown();
    return level ? (this.columns()[level - 1].find(o => this.isActiveAt(level - 1, o.value))?.label ?? '') : '';
  });

  protected readonly backLabel = useI18nFormatter('cascader.back', 'Back to {{label}}');

  /** Label trail joined by `separator()` — what the trigger shows. */
  protected readonly displayLabel = computed(() => {
    const p = this.path();
    if (p.length === 0) return null;
    const labels: string[] = [];
    let list: readonly WrCascaderOption<T>[] = this.options();
    for (const v of p) {
      const node = list.find(o => o.value === v);
      if (!node) return null;
      labels.push(node.label);
      list = node.children ?? [];
    }
    const sep = ` ${this.separator()} `;
    return labels.join(sep);
  });

  protected readonly hasSelection = computed(() => this.path().length > 0);

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-cascader--${size}`);
    if (this.rounded()) parts.push('wr-cascader--rounded');
    if (this.block()) parts.push('wr-cascader--block');
    if (this.isOpen()) parts.push('wr-cascader--open');
    if (this.disabled()) parts.push('wr-cascader--disabled');
    else if (this.readonly()) parts.push('wr-cascader--readonly');
    return parts.join(' ');
  });

  protected readonly panelTpl = viewChild.required('panelTpl', { read: TemplateRef });

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly overlay = inject(WR_OVERLAY);
  private readonly outsideClick = inject(WrOutsideClick);
  private readonly vcr = inject(ViewContainerRef);
  private readonly scrollStrategies = inject(ScrollStrategyOptions);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  /**
   * Ambient reading direction, for the open panel alone — nothing in this
   * component reads it directly. Optional so a bare `TestBed` needs no
   * provider; `Directionality` is root-provided anyway, and a missing one
   * simply reads as `ltr`.
   */
  private readonly dir = inject(Directionality, { optional: true });
  private overlayRef: OverlayRef | null = null;

  constructor() {
    // Same contract as wr-select / wr-dropdown / wr-lightbox: an overlay lives in
    // the CDK container, not in this component's view, so destroying the
    // component while the panel is open would strand the pane and its scroll
    // strategy.
    this.destroyRef.onDestroy(() => this.closeOverlay(false));

    effect(() => {
      if (this.isOpen()) {
        this.openOverlay();
      } else {
        this.closeOverlay();
      }
    });

    // Close the panel if the control becomes disabled or read-only while open.
    effect(() => {
      if (this.disabled() || this.readonly()) this.openState.set(false);
    });

    // Mirror an external `value` write into the internal path/activePath
    // (the old `writeValue`). Skipped when the write merely echoes the
    // committed path, so a live drill-down can never be clobbered.
    effect(() => {
      // Coerce null/undefined/non-array to an empty path — a classic-forms
      // binding can write null, which the old `writeValue(value: unknown)`
      // treated as "no selection" too.
      const value = this.value();
      untracked(() => {
        const next: readonly T[] = Array.isArray(value) ? (value as readonly T[]) : [];
        if (this.pathsEqual(this.path(), next)) return;
        this.path.set(next);
        this.activePath.set(next);
      });
    });
  }

  /**
   * Focus the trigger — what Signal Forms calls to focus this control. The
   * panel stays shut: ArrowDown or a click opens it, the way it does after Tab.
   */
  focus(options?: FocusOptions): void {
    this.host.nativeElement.querySelector<HTMLElement>('.wr-cascader__trigger')?.focus(options);
  }

  /** Open the panel on the selected path, as the trigger does. Refused while disabled or read-only. */
  open(): void {
    if (this.disabled() || this.readonly() || this.isOpen()) return;
    this.activePath.set(this.openPath());
    this.openState.set(true);
  }

  /** Close the panel. */
  close(): void {
    this.openState.set(false);
  }

  // Template handlers

  protected onTriggerClick(): void {
    if (this.disabled() || this.readonly()) return;
    if (!this.isOpen()) this.activePath.set(this.openPath());
    this.openState.update(v => !v);
  }

  /**
   * ArrowDown / ArrowUp open the panel, Alt+ArrowDown included — the combobox way in,
   * and the shape `wr-dropdown`'s trigger uses. Enter and Space need no branch: the
   * trigger is a real `<button>`, so the browser turns them into the click above.
   *
   * Opening leaves the caret here unless `autoFocus` asks, so while the panel is
   * up the trigger is the way in: see {@link enterPanelFromTrigger}.
   */
  protected onTriggerKeydown(event: KeyboardEvent): void {
    if (this.disabled() || this.readonly()) return;
    if (this.isOpen()) {
      this.enterPanelFromTrigger(event);
      return;
    }

    // Backspace is the × from the keyboard, and it has to be: the × is a
    // `tabindex="-1"` span INSIDE this button, and a keydown goes to the focused
    // element, so the `(keydown.enter)` / `(keydown.space)` it used to carry could
    // never fire. Clearing was reachable by pointer alone — a WCAG 2.1.1 failure,
    // not a missing convenience. The span stays unfocusable, because a focusable
    // child of a button is `nested-interactive`. Same key, same gating as
    // `wr-select`: `clearable()` IS the clear control, so a consumer who turned
    // the × off did not ask for a keyboard twin of it.
    if (event.key === 'Backspace') {
      if (!this.clearable() || !this.hasSelection()) return;
      event.preventDefault();
      this.clearSelection(event);
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    this.activePath.set(this.openPath());
    this.openState.set(true);
  }

  /**
   * Keys on the trigger while the panel is open. The arrows and Tab move to the
   * panel's tab stop: the pane sits at the end of `<body>`, where the browser's
   * own Tab would not find it. A letter jumps to the option of that column it
   * starts. Shift+Tab, or Tab with nothing to land on, closes the panel and
   * moves on through the page.
   */
  private enterPanelFromTrigger(event: KeyboardEvent): void {
    const pane = this.overlayRef?.overlayElement;
    if (!pane || event.defaultPrevented) return;
    const stop = pane.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');

    if (wrIsPrintableKey(event) && event.key !== ' ') {
      const column = stop?.closest<HTMLElement>('[role="group"]');
      if (column && this.typeAhead(column, null, event)) event.preventDefault();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey) return;
    if (event.key === 'Tab') {
      if (event.shiftKey || !stop) {
        this.openState.set(false);
        return;
      }
    } else if (event.shiftKey || (event.key !== 'ArrowDown' && event.key !== 'ArrowUp')) {
      return;
    }
    event.preventDefault();
    stop?.focus({ focusVisible: true });
  }

  protected onOptionClick(colIndex: number, opt: WrCascaderOption<T>, event: Event): void {
    event.stopPropagation();
    if (opt.disabled || this.disabled() || this.readonly()) return;

    const head = this.activePath().slice(0, colIndex);
    const newPath = [...head, opt.value];

    const hasChildren = !!opt.children?.length;

    // Always update active column for visual feedback / next column.
    this.activePath.set(newPath);
    // A pointer click focuses the option anyway (see `onOptionFocus`); a scripted
    // `click()` does not, and the tab stop belongs where the choice was made.
    this.cursor.set({ col: colIndex, value: opt.value });

    // Commit when we've reached a leaf, or when changeOnSelect is on.
    if (!hasChildren || this.changeOnSelect()) {
      this.path.set(newPath);
      this.value.set(newPath);
      this.touch.emit();
      // Close once we hit a true leaf — parent commits keep the panel open.
      if (!hasChildren) this.openState.set(false);
    }

    // The tapped row leaves the screen with its level.
    if (hasChildren && this.narrow()) this.focusLevel(colIndex + 1, (event as UIEvent).detail === 0);
  }

  protected goBack(event: Event): void {
    this.showParent(this.firstShown(), (event as UIEvent).detail === 0);
  }

  /**
   * The tree keys the panel's roles promise, per the APG tree pattern: Up / Down
   * within a column, Home / End to its ends, the inline-end arrow into a branch's
   * children — opening the next column on the way — and the inline-start arrow back
   * to the option the column belongs to, or, from a root, closing the column it
   * opened. A letter moves to the next option in the column whose label starts with
   * what was typed. Enter and Space stay the commit.
   *
   * These are the ONLY way between options: the panel holds one tab stop (see
   * {@link tabStop}), and Tab leaves it.
   */
  protected onOptionKeydown(colIndex: number, opt: WrCascaderOption<T>, event: KeyboardEvent): void {
    const current = event.currentTarget as HTMLElement;
    const column = current.closest<HTMLElement>('[role="group"]');
    if (!column) return;
    // Before the modifier check, because Shift is how a capital letter is typed.
    if (wrIsPrintableKey(event) && event.key !== ' ') {
      this.typeAhead(column, current, event);
      event.preventDefault();
      return;
    }
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const rtl = this.dir?.value === 'rtl';
    const inward = rtl ? 'ArrowLeft' : 'ArrowRight';
    const outward = rtl ? 'ArrowRight' : 'ArrowLeft';
    const enabled = [...column.querySelectorAll<HTMLElement>('[role="treeitem"]')].filter(
      o => o.getAttribute('aria-disabled') !== 'true'
    );
    const at = enabled.indexOf(current);

    switch (event.key) {
      case 'ArrowDown':
        enabled[at + 1]?.focus({ focusVisible: true });
        break;
      case 'ArrowUp':
        if (at > 0) enabled[at - 1].focus({ focusVisible: true });
        break;
      case 'Home':
        enabled[0]?.focus({ focusVisible: true });
        break;
      case 'End':
        enabled[enabled.length - 1]?.focus({ focusVisible: true });
        break;
      case inward: {
        if (opt.disabled || !opt.children?.length || this.disabled() || this.readonly()) break;
        this.activePath.set([...this.activePath().slice(0, colIndex), opt.value]);
        this.focusLevel(colIndex + 1, true);
        break;
      }
      case outward: {
        if (colIndex > 0 && this.drilled()) {
          this.showParent(colIndex, true);
        } else if (colIndex > 0) {
          const parent = this.parentOptionId(colIndex);
          if (parent)
            this.overlayRef?.overlayElement.querySelector<HTMLElement>(`#${parent}`)?.focus({ focusVisible: true });
        } else if (opt.children?.length && this.isActiveAt(colIndex, opt.value)) {
          this.activePath.set([]);
        }
        break;
      }
      case ' ':
        // The commit is `(keydown.space)`'s; the page scrolling a screen under the
        // panel is the browser's, and it went with every Space on an option.
        break;
      default:
        return;
    }
    event.preventDefault();
  }

  /** Drop the level a drilled panel shows and land on the row that opened it. */
  private showParent(level: number, focusVisible: boolean): void {
    const parent = this.parentOptionId(level);
    this.activePath.set(this.activePath().slice(0, level - 1));
    this.focusAfterRender(`#${parent}`, focusVisible);
  }

  private focusLevel(level: number, focusVisible: boolean): void {
    this.focusAfterRender(`#${this.columnId(level)} [role="treeitem"]:not([aria-disabled="true"])`, focusVisible);
  }

  /** The row is not in the DOM until the render the path's write schedules. */
  private focusAfterRender(selector: string, focusVisible: boolean): void {
    afterNextRender(
      () => {
        const pane = this.overlayRef?.overlayElement;
        if (!pane) return;
        // A drilled panel is wider than the columns it took the place of.
        if (this.narrow()) this.overlayRef?.updatePosition();
        const target =
          pane.querySelector<HTMLElement>(selector) ?? pane.querySelector<HTMLElement>('.wr-cascader__back');
        target?.focus({ focusVisible });
      },
      { injector: this.injector }
    );
  }

  /** What an opening panel expands: a narrow one stops at the level of the chosen option. */
  private openPath(): readonly T[] {
    const path = this.path();
    if (!this.narrow()) return path;
    let list: readonly WrCascaderOption<T>[] = this.options();
    let branch = false;
    for (const value of path) {
      const node = list.find(o => o.value === value);
      branch = !!node?.children?.length;
      list = node?.children ?? [];
    }
    return branch ? path.slice(0, -1) : path;
  }

  /**
   * A drilled panel has two tab stops, the back button and the tree's.
   *
   * @returns whether the key moved between them.
   */
  private tabWithinPane(pane: HTMLElement, event: KeyboardEvent): boolean {
    if (event.key !== 'Tab' || event.altKey || event.ctrlKey || event.metaKey) return false;
    const back = pane.querySelector<HTMLElement>('.wr-cascader__back');
    if (!back) return false;
    const active = pane.ownerDocument.activeElement;
    let target: HTMLElement | null = null;
    if (event.shiftKey) {
      if (active?.getAttribute('role') === 'treeitem') target = back;
    } else if (active === back) {
      target = pane.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]');
    }
    if (!target) return false;
    event.preventDefault();
    target.focus({ focusVisible: true });
    return true;
  }

  /** The caret reached an option, by whatever route — the tab stop follows it. */
  protected onOptionFocus(colIndex: number, opt: WrCascaderOption<T>): void {
    if (opt.disabled) return;
    this.cursor.set({ col: colIndex, value: opt.value });
  }

  /** Whether this option is the panel's one `tabindex="0"`. */
  protected isTabStop(colIndex: number, opt: WrCascaderOption<T>): boolean {
    const stop = this.tabStop();
    return !opt.disabled && stop !== null && stop.col === colIndex && stop.value === opt.value;
  }

  /**
   * Move to the next enabled option in `column` whose label starts with the letters
   * typed so far: {@link wrTypeahead} over the column's labels. `current` is
   * `null` when the caret is not in the column yet.
   *
   * @returns whether the caret moved.
   */
  private typeAhead(column: HTMLElement, current: HTMLElement | null, event: KeyboardEvent): boolean {
    const enabled = [...column.querySelectorAll<HTMLElement>('[role="treeitem"]')].filter(
      o => o.getAttribute('aria-disabled') !== 'true'
    );
    const labels = enabled.map(o => o.querySelector('.wr-cascader__opt-label')?.textContent ?? '');
    const index = this.typeahead.handleKey(event, labels, current ? enabled.indexOf(current) : -1);
    if (index === null || index < 0) return false;
    enabled[index].focus({ focusVisible: true });
    return true;
  }

  protected clearSelection(event: Event): void {
    event.stopPropagation();
    if (this.disabled() || this.readonly()) return;
    this.path.set([]);
    this.activePath.set([]);
    this.value.set([]);
    this.touch.emit();
  }

  protected isActiveAt(colIndex: number, value: T): boolean {
    return this.activePath()[colIndex] === value;
  }

  /**
   * Whether the row is drawn as the current one: the option walked into, and in
   * a column nobody has walked on from, the one that leads to the chosen value.
   */
  protected isMarkedAt(colIndex: number, value: T): boolean {
    const active = this.activePath();
    if (colIndex < active.length) return active[colIndex] === value;
    const path = this.path();
    return path[colIndex] === value && this.pathsEqual(path.slice(0, colIndex), active);
  }

  /**
   * Whether this option is the committed choice — `null` when it is not a
   * choice at all.
   *
   * Two questions the panel has to keep apart, and `--active` answers only the
   * first: `activePath()` is where the user has NAVIGATED to, `path()` is what
   * they have COMMITTED. They agree once a leaf is picked and diverge for the
   * whole walk down.
   *
   * `null` — the attribute absent — on a branch while `changeOnSelect` is off,
   * because such a branch genuinely cannot be chosen; ARIA reads a missing
   * `aria-selected` as "not selectable", which is exactly true here. That makes
   * this binding the first expression the `changeOnSelect` contract has ever had
   * in ARIA, in both directions.
   */
  protected isSelectedAt(colIndex: number, opt: WrCascaderOption<T>): boolean | null {
    const committable = !opt.children?.length || this.changeOnSelect();
    if (!committable) return null;
    const path = this.path();
    return colIndex === path.length - 1 && path[colIndex] === opt.value;
  }

  /** Stable id for one option — what a column's `aria-labelledby` points at. */
  protected optionId(colIndex: number, optIndex: number): string {
    return `${this.panelId}-opt-${colIndex}-${optIndex}`;
  }

  /** Stable id for one column — what an expanded branch's `aria-controls` points at. */
  protected columnId(colIndex: number): string {
    return `${this.panelId}-col-${colIndex}`;
  }

  /**
   * The option whose children a column holds, by id — its accessible name.
   *
   * The columns are DOM SIBLINGS, so nothing in the markup says the second one
   * belongs to "Europe". Column 0 has no parent and stays unnamed; the tree
   * itself already carries the control's name.
   */
  protected parentOptionId(colIndex: number): string | null {
    if (colIndex === 0) return null;
    const parent = this.columns()[colIndex - 1] ?? [];
    const index = parent.findIndex(o => this.isActiveAt(colIndex - 1, o.value));
    return index < 0 ? null : this.optionId(colIndex - 1, index);
  }

  private pathsEqual(a: readonly T[], b: readonly T[]): boolean {
    return a.length === b.length && a.every((v, i) => v === b[i]);
  }

  // Overlay

  private openOverlay(): void {
    if (this.overlayRef) return;
    // Each open starts from the selected path, not from where the last visit ended.
    this.cursor.set(null);

    const positionStrategy = this.overlay
      .position()
      .flexibleConnectedTo(this.host)
      .withPositions([
        { originX: 'start', originY: 'bottom', overlayX: 'start', overlayY: 'top' },
        { originX: 'start', originY: 'top', overlayX: 'start', overlayY: 'bottom' },
      ])
      .withViewportMargin(untracked(this.narrow) ? 8 : 0)
      .withPush(true);

    this.overlayRef = this.overlay.create({
      positionStrategy,
      scrollStrategy: this.scrollStrategies.reposition(),
      panelClass: wrToClassList('wr-cascader-overlay', this.panelClass()),
    });

    // The columns cascade inline-wards, and the CDK captured the direction as a
    // string when this ref was created — so a flip while the panel is open left
    // the whole cascade running the other way from the page around it.
    wrFollowDirection(this.overlayRef, this.dir, this.injector);

    const portal = new TemplatePortal(this.panelTpl(), this.vcr);
    this.overlayRef.attach(portal);

    // Opening moves no focus unless `autoFocus` asks. The pane is appended to
    // `<body>`, where Tab from the trigger would not find it, so the trigger's
    // own arrows and Tab walk in: see `enterPanelFromTrigger`.
    //
    // `afterNextRender`, NOT `queueMicrotask`: under zoneless CD change detection runs
    // in a macrotask, so a microtask queued here fires before the columns are in the
    // DOM — the trap that once left `wr-calendar`'s ring and its real focus on
    // different days.
    if (this.autoFocus()) afterNextRender(() => this.focusPanelOption(), { injector: this.injector });

    this.outsideClick
      .outsidePointerEvents(this.overlayRef)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (this.host.nativeElement.contains(event.target as Node)) return;
        this.openState.set(false);
      });

    this.overlayRef
      .keydownEvents()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe(event => {
        if (event.key === 'Escape') {
          event.preventDefault();
          this.openState.set(false);
          return;
        }
        if (this.overlayRef && this.tabWithinPane(this.overlayRef.overlayElement, event)) return;
        if (this.overlayRef && tabLeavesPane(this.overlayRef.overlayElement, event)) {
          this.host.nativeElement.querySelector<HTMLElement>('.wr-cascader__trigger')?.focus();
          this.openState.set(false);
        }
      });

    this.opened.emit();
  }

  /**
   * The option the panel opens on: its tab stop, which on open is the selected path's
   * leaf, else the first enabled root (see {@link tabStop}). A disabled option is
   * never the stop, so `focus()` cannot land on a choice nobody can make.
   */
  private focusPanelOption(): void {
    this.overlayRef?.overlayElement.querySelector<HTMLElement>('[role="treeitem"][tabindex="0"]')?.focus();
  }

  /** `notify: false` is the destroy path: an output cannot emit from a destroyed view. */
  private closeOverlay(notify = true): void {
    if (!this.overlayRef) return;
    // Every option commits on Enter, so on the keyboard the caret is INSIDE the
    // pane when a choice is made — and the ordinary way to finish choosing (`onOptionClick` on a leaf) closes it.
    // Disposing without handing focus back dropped it on `<body>` on the SUCCESS
    // path, not merely on dismissal: a keyboard user who had just picked a value
    // then had to Tab from the top of the document to get back to the control.
    // Untouched when focus had already moved elsewhere — that click is usually
    // what closed us, and stealing the caret back would fight the user for it.
    const pane = this.overlayRef.overlayElement;
    const focusWasInside = pane.contains(this.host.nativeElement.ownerDocument.activeElement);
    this.overlayRef.dispose();
    this.overlayRef = null;
    if (!notify) return;
    if (focusWasInside) this.host.nativeElement.querySelector<HTMLElement>('.wr-cascader__trigger')?.focus();
    this.closed.emit();
  }
}

export type { WrCascaderOption } from './types';
