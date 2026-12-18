/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import {
  Component,
  HostAttributeToken,
  ElementRef,
  Injector,
  ViewEncapsulation,
  afterNextRender,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
} from '@angular/core';
import type { FormValueControl } from '@angular/forms/signals';

import { WrButton } from 'ngwr/button';
import { WrCheckbox } from 'ngwr/checkbox';
import { WR_FORM_FIELD, useFormFieldAria } from 'ngwr/form';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WrInput } from 'ngwr/input';
import { wrCheckStyles } from 'ngwr/utils';

import type { WrTransferItem, WrTransferSize } from './types';

/** A pane's rows plus the header state derived from them. */
interface PaneState {
  readonly rows: readonly WrTransferItem[];
  /**
   * The staged values this pane is actually SHOWING — visible and enabled. The
   * staging signals can hold more than that (a filter change hides rows without
   * unstaging them), and every consumer of the staged set has to agree on which
   * one it means: the count, the header checkbox and the move all read this.
   */
  readonly checked: readonly unknown[];
  readonly checkedCount: number;
  readonly enabledCount: number;
  readonly allChecked: boolean;
  readonly someChecked: boolean;
}

/**
 * Dual-listbox picker: two panes and the buttons that move rows between them.
 *
 * The full item set is `[items]` and the RIGHT pane is the value — `[(value)]`
 * holds the chosen `WrTransferItem['value']`s, everything else stays left. The
 * checked state inside each pane is transient staging, deliberately not part of
 * the value: what a form cares about is which rows ended up on the right.
 *
 * A signal-forms native control (`FormValueControl<readonly unknown[]>`), so
 * `[formField]` binds straight to `value`; `[(ngModel)]` and reactive forms keep
 * working through Angular's bridge, and `[(value)]` is the standalone shape.
 *
 * @example
 * ```html
 * <!-- Standalone -->
 * <wr-transfer [items]="permissions" [(value)]="granted" />
 *
 * <!-- Searchable, with pane titles -->
 * <wr-transfer
 *   searchable
 *   sourceTitle="Available"
 *   targetTitle="Granted"
 *   [items]="permissions"
 *   [formField]="form.granted"
 * />
 * ```
 *
 * @see https://ngwr.dev/reference/components/transfer
 */
@Component({
  selector: 'wr-transfer',
  templateUrl: './transfer.html',
  encapsulation: ViewEncapsulation.None,
  host: {
    class: 'wr-transfer',
    '[class]': 'classes()',
    // `role="group"` so the error state below has somewhere legible to live: the
    // control is a composite with no single element carrying its semantics, and
    // `aria-invalid` on a bare `generic` host is announced by nothing.
    role: 'group',
    // See `wr-checkbox-group`: not labelable, so the field's label named
    // nothing and the composite announced only its inner parts.
    '[attr.aria-labelledby]': 'labelledBy()',
    '[attr.aria-label]': 'hostAriaLabel()',
    '[attr.aria-invalid]': 'fieldAria.ariaInvalid()',
    '[attr.aria-describedby]': 'fieldAria.describedBy()',
  },
  // The transfer is the control a `<wr-form-field>` wraps; the checkboxes and
  // the search inputs in its own template are parts, not controls. Without this
  // shield each of them found the field's token and announced the one error as
  // its own — which is why `fieldAria` below reads the field with `skipSelf`.
  providers: [{ provide: WR_FORM_FIELD, useValue: null }],
  imports: [WrButton, WrCheckbox, WrInput],
})
export class WrTransfer implements FormValueControl<readonly unknown[]> {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('transfer');
    if (typeof ngDevMode === 'undefined' || ngDevMode) effect(() => this.warnAboutOrphans(this.orphans()));
  }

  /** Every row, in either pane. Membership of the right pane is `value`. */
  readonly items = input<readonly WrTransferItem[]>([]);

  /**
   * Values currently in the RIGHT pane. Two-way bindable; bound automatically
   * by `[formField]` / `[(ngModel)]`.
   */
  readonly value = model<readonly unknown[]>([]);

  /** Emitted on blur / commit so a bound field marks itself touched. */
  readonly touch = output<void>();

  /** Disable the whole control. @default false */
  readonly disabled = input(false, { transform: coerceBooleanProperty });

  /**
   * Refuse changes to the value while both panes stay focusable and readable.
   * Bound automatically from the field's readonly state when used with
   * `[formField]`.
   *
   * The move buttons go inert and the row checkboxes go read-only; SEARCH keeps
   * working, because filtering a pane changes what is shown and not what is
   * chosen. No `aria-readonly` on the host: role `group` does not support the
   * state, so each row's checkbox mirrors its own instead.
   *
   * @default false
   */
  readonly readonly = input(false, { transform: coerceBooleanProperty });

  /** The surrounding `<wr-form-field>`'s error state. @internal */
  protected readonly fieldAria = useFormFieldAria({ skipSelf: true });
  /**
   * The author's own `aria-labelledby`, read as a static host attribute.
   *
   * A host binding WRITES the attribute, so binding the field's label
   * unconditionally would REMOVE a reference the consumer put there by hand:
   * `<wr-segmented aria-labelledby="range-question">` went nameless the moment
   * the field's label was `null`, which a harness spec caught one commit after
   * it was introduced. `HostAttributeToken` reads it at construction without
   * touching the DOM, so this stays SSR-safe, and the author's own reference
   * wins — the same precedence `[ariaLabel]` has everywhere else.
   */
  private readonly ownLabelledBy = inject(new HostAttributeToken('aria-labelledby'), { optional: true });
  private readonly ownAriaLabel = inject(new HostAttributeToken('aria-label'), { optional: true });
  /** `ariaLabel` unless the author's `aria-labelledby` names it, else the author's own `aria-label`. */
  protected readonly hostAriaLabel = computed(
    () => (this.ownLabelledBy ? null : this.ariaLabel()) ?? this.ownAriaLabel
  );

  /** The surrounding field's label, unless the author named the control. */
  protected readonly labelledBy = computed(
    () => this.ownLabelledBy ?? (this.ariaLabel() ? null : this.fieldAria.labelledBy())
  );

  /**
   * Accessible name of the two lists, for one with no visible label. An
   * `aria-labelledby` on the element wins over it, and it wins over the label
   * of a surrounding `<wr-form-field>`.
   */
  readonly ariaLabel = input<string | null>(null);

  /**
   * Control size: the panes, the headings, the rows and the move buttons. Row
   * text is 12, 14 and 16px. The checkboxes, search boxes and buttons inside
   * are `sm` controls at `sm` and `md`, and `md` controls at `lg`.
   *
   * @default 'md'
   */
  readonly size = input<WrTransferSize>('md');

  /** Size of the checkboxes, search boxes and buttons the panes render. */
  protected readonly controlSize = computed(() => (this.size() === 'lg' ? 'md' : 'sm'));

  /** Show a filter box above each pane. @default false */
  readonly searchable = input(false, { transform: coerceBooleanProperty });

  /** Heading above the left pane. Falls back to `transfer.source`. */
  readonly sourceTitle = input<string | null>(null);

  /** Heading above the right pane. Falls back to `transfer.target`. */
  readonly targetTitle = input<string | null>(null);

  /** Placeholder in both filter boxes. Falls back to `transfer.search`. */
  readonly searchPlaceholder = input<string | null>(null);

  /** Shown in a pane with no rows. Falls back to `transfer.empty`. */
  readonly emptyText = input<string | null>(null);

  /**
   * Accessible name of each pane's select-all checkbox, composed with the pane
   * heading. Falls back to `transfer.selectAll`.
   */
  readonly selectAllLabel = input<string | null>(null);

  /** Accessible name of the move-right button. Falls back to `transfer.toTarget`. */
  readonly toTargetLabel = input<string | null>(null);

  /** Accessible name of the move-left button. Falls back to `transfer.toSource`. */
  readonly toSourceLabel = input<string | null>(null);

  protected readonly resolvedSourceTitle = useI18nText(this.sourceTitle, 'transfer.source', 'Available');
  protected readonly resolvedTargetTitle = useI18nText(this.targetTitle, 'transfer.target', 'Selected');
  protected readonly resolvedSearch = useI18nText(this.searchPlaceholder, 'transfer.search', 'Search');
  protected readonly resolvedEmpty = useI18nText(this.emptyText, 'transfer.empty', 'Nothing here');
  protected readonly resolvedSelectAll = useI18nText(this.selectAllLabel, 'transfer.selectAll', 'Select all');

  /**
   * The select-all checkbox's accessible name, composed IN THE CATALOG.
   *
   * It used to be a template literal — `` `${title} — ${selectAll}` `` — which
   * froze both the separator and the operand order into English. A translator
   * could change each half and not the sentence they make, which is the exact
   * defect the calendar and event-calendar catalogs were rewritten to remove.
   * The key ships as `{{pane}} — {{action}}` in every locale, so nothing reads
   * differently today and every locale can now reorder it without a code change.
   */
  protected readonly selectAllAria = useI18nFormatter('transfer.selectAllAria', '{{pane}} — {{action}}');

  /** The search input's accessible name, composed in the catalog for the same reason as `selectAllAria`. */
  protected readonly searchAria = useI18nFormatter('transfer.searchAria', '{{title}} - {{search}}');
  protected readonly resolvedToTarget = useI18nText(this.toTargetLabel, 'transfer.toTarget', 'Move to selected');
  protected readonly resolvedToSource = useI18nText(this.toSourceLabel, 'transfer.toSource', 'Move to available');

  /** `{{checked}} / {{total}}` under each heading. @internal */
  protected readonly countLabel = useI18nFormatter('transfer.count', '{{checked}} / {{total}}');

  /** Pane order — the template iterates it so both panes share one block. */
  protected readonly panes = ['source', 'target'] as const;

  private readonly sourceQuery = signal('');
  private readonly targetQuery = signal('');

  /** Staged rows, per pane. Cleared as soon as a move commits them. */
  private readonly sourceChecked = signal<readonly unknown[]>([]);
  private readonly targetChecked = signal<readonly unknown[]>([]);
  private readonly sourceStaged = computed(() => new Set(this.sourceChecked()));
  private readonly targetStaged = computed(() => new Set(this.targetChecked()));

  // The value as a guaranteed array — a classic-forms binding can write null even
  // though the type is `readonly unknown[]`, so normalise every read. Same hazard
  // `wr-checkbox-group` guards; here an unguarded `.map` threw outright.
  private readonly selected = computed<readonly unknown[]>(() => {
    const v = this.value();
    return Array.isArray(v) ? v : [];
  });

  private readonly valueSet = computed(() => new Set(this.selected()));

  protected readonly source = computed<PaneState>(() =>
    this.pane(
      this.items().filter(item => !this.valueSet().has(item.value)),
      this.sourceQuery(),
      this.sourceChecked()
    )
  );

  /** The first item per value, which is the one a scan of `items` would find. */
  private readonly itemByValue = computed(() => {
    const map = new Map<unknown, WrTransferItem>();
    for (const item of this.items()) if (!map.has(item.value)) map.set(item.value, item);
    return map;
  });

  // Right-pane order follows `value`, not `items`: the order a user built is
  // the one they expect to read back. Resolved apart from `target`, so a
  // keystroke in the filter or a ticked row does not walk the value again.
  private readonly targetRows = computed<readonly WrTransferItem[]>(() => {
    const byValue = this.itemByValue();
    return this.selected()
      .map(v => byValue.get(v))
      .filter((item): item is WrTransferItem => item !== undefined);
  });

  protected readonly target = computed<PaneState>(() =>
    this.pane(this.targetRows(), this.targetQuery(), this.targetChecked())
  );

  /** Values no item matches. Equal by content, so its reader runs once per distinct set. */
  private readonly orphans = computed<readonly unknown[]>(
    () => {
      const byValue = this.itemByValue();
      return this.selected().filter(v => !byValue.has(v));
    },
    { equal: (a, b) => a.length === b.length && a.every((v, i) => Object.is(v, b[i])) }
  );

  /**
   * Say something when `value` holds a value no `items` entry matches.
   *
   * Such a value is in NEITHER pane — the left one filters out anything already
   * selected and the right one can only render rows it found — and the header
   * counts the rows it shows, so nothing on screen contradicts anything. The
   * result is a value the user can neither see nor remove, and no sign that it
   * is there.
   *
   * A warning rather than an invented row, which matches how the library treats
   * the same question elsewhere: `wr-select` renders a value outside its option
   * list only under an explicit `freeText`, so an unmatched value is a mode a
   * consumer opts into, not a shape a component guesses at. It also stays quiet
   * about the common transient case — `items` arriving after `value` — because
   * the message names the values and a developer can see them settle.
   */
  private warnAboutOrphans(orphans: readonly unknown[]): void {
    if (orphans.length === 0) return;

    // eslint-disable-next-line no-console -- dev-mode validation
    console.warn(
      `[NGWR] <wr-transfer>: ${orphans.length} value(s) in \`value\` match no \`items\` entry ` +
        `and are rendered in neither pane, so a user can neither see nor remove them: ` +
        `${orphans.map(v => JSON.stringify(v)).join(', ')}. ` +
        `If \`items\` loads after \`value\`, this settles on its own.`
    );
  }

  protected readonly canMoveRight = computed(
    () => !this.disabled() && !this.readonly() && this.source().checkedCount > 0
  );
  protected readonly canMoveLeft = computed(
    () => !this.disabled() && !this.readonly() && this.target().checkedCount > 0
  );

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    const size = this.size();
    if (size !== 'md') parts.push(`wr-transfer--${size}`);
    if (this.disabled()) parts.push('wr-transfer--disabled');
    else if (this.readonly()) parts.push('wr-transfer--readonly');
    if (this.searchable()) parts.push('wr-transfer--searchable');
    return parts.join(' ');
  });

  protected isChecked(pane: 'source' | 'target', item: WrTransferItem): boolean {
    return (pane === 'source' ? this.sourceStaged() : this.targetStaged()).has(item.value);
  }

  protected toggle(pane: 'source' | 'target', item: WrTransferItem, checked: boolean): void {
    if (item.disabled || this.readonly()) return;
    const box = pane === 'source' ? this.sourceChecked : this.targetChecked;
    const current = box();
    if (checked) {
      box.set([...current, item.value]);
      return;
    }
    // A `Set` compares with SameValueZero, which is what `WrTransferItem['value']`
    // is documented to use and what `isChecked`'s `has` already does. A `!==`
    // filter cannot remove `NaN` from its own list, so such a row drew itself
    // unchecked while staying staged.
    const next = new Set(current);
    next.delete(item.value);
    box.set([...next]);
  }

  /**
   * Header checkbox — stages or clears every enabled row the filter shows, and
   * only those. Staging outlives a filter change, so a row the filter hides keeps
   * whatever state it had: setting the whole box here unstaged hidden rows on a
   * clear and dropped them on a select, which the pane only revealed once the
   * search was emptied.
   */
  protected toggleAll(pane: 'source' | 'target', checked: boolean): void {
    if (this.readonly()) return;
    const state = pane === 'source' ? this.source() : this.target();
    const box = pane === 'source' ? this.sourceChecked : this.targetChecked;
    const next = new Set(box());
    for (const item of state.rows) {
      if (item.disabled) continue;
      if (checked) next.add(item.value);
      else next.delete(item.value);
    }
    box.set([...next]);
  }

  protected onSearch(pane: 'source' | 'target', event: Event): void {
    const query = (event.target as HTMLInputElement | null)?.value ?? '';
    (pane === 'source' ? this.sourceQuery : this.targetQuery).set(query);
  }

  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly injector = inject(Injector);

  /**
   * Focus the transfer — what Signal Forms calls to focus this control. The
   * host is a `group` with no tab stop of its own, so focus goes to the left
   * pane's filter when the panes are searchable, otherwise to the first row that
   * can still be ticked — on the right, once nothing on the left can be.
   *
   * The pane's select-all box comes first in the tab order and is passed over
   * on purpose: it acts on every row at once, and a form pointing at the field
   * is asking for a choice. A disabled transfer has nothing left to focus.
   */
  focus(options?: FocusOptions): void {
    this.host.nativeElement
      .querySelector<HTMLInputElement>(
        '.wr-transfer__search input:not([disabled]), .wr-transfer__item input:not([disabled])'
      )
      ?.focus(options);
  }

  /**
   * Keep focus in the widget after a move.
   *
   * A move empties the pane's staging set, which is exactly what disables the
   * button that was just pressed — so the element holding DOM focus went
   * `disabled` as a RESULT of its own activation and the browser dropped focus
   * to `<body>`. From there the next Tab restarts at the top of the document,
   * which for a keyboard user is being thrown out of a control they were in the
   * middle of using.
   *
   * The landing is the FIRST ROW OF THE PANE THE ROWS ARRIVED IN, and the
   * obvious alternative does not work: after a move BOTH buttons are disabled,
   * because each needs something ticked and the move cleared the tick on one
   * side and arrived unticked on the other. The rows that just moved are where
   * the user's attention is and where the next action lives, so that is where
   * focus goes.
   *
   * With no row to land on, the pane's filter takes the focus, then its
   * select-all box.
   *
   * `afterNextRender`, not `queueMicrotask`: under zoneless CD the microtask
   * runs before the moved rows are in the DOM, so the focus call would land on
   * the pane as it was before the move.
   */
  private restoreFocusAfterMove(landing: 'source' | 'target'): void {
    afterNextRender(
      () => {
        const root = this.host.nativeElement;
        const pane =
          landing === 'target'
            ? root.querySelector<HTMLElement>('.wr-transfer__pane--target')
            : root.querySelector<HTMLElement>('.wr-transfer__pane:not(.wr-transfer__pane--target)');
        // A filter or an all-disabled pane can leave no row to land on.
        const enabled = (selector: string): HTMLInputElement | null | undefined =>
          pane?.querySelector<HTMLInputElement>(`${selector} input:not([disabled])`);
        const target =
          enabled('.wr-transfer__item') ?? enabled('.wr-transfer__search') ?? enabled('.wr-transfer__head');
        target?.focus();
      },
      { injector: this.injector }
    );
  }

  protected moveRight(): void {
    if (this.disabled() || this.readonly()) return;
    // `source().checked`, not the raw staging box: rows a filter change hid are
    // neither counted nor ticked any more, so moving them would transfer rows the
    // pane never showed as chosen — and, since staging outlives an external write
    // to `value`, could land the same value on the right twice.
    const moving = this.source().checked;
    if (moving.length === 0) return;
    this.value.set([...this.selected(), ...moving]);
    this.sourceChecked.set([]);
    this.touch.emit();
    this.restoreFocusAfterMove('target');
  }

  protected moveLeft(): void {
    if (this.disabled() || this.readonly()) return;
    const moving = new Set(this.target().checked);
    if (moving.size === 0) return;
    this.value.set(this.selected().filter(v => !moving.has(v)));
    this.targetChecked.set([]);
    this.touch.emit();
    this.restoreFocusAfterMove('source');
  }

  /** Filter, then derive the header state from what survived. */
  private pane(rows: readonly WrTransferItem[], query: string, checked: readonly unknown[]): PaneState {
    const q = query.trim().toLowerCase();
    const visible = q ? rows.filter(item => item.label.toLowerCase().includes(q)) : rows;
    const enabled = visible.filter(item => !item.disabled);
    const staged = new Set(checked);
    const shown = enabled.filter(item => staged.has(item.value)).map(item => item.value);
    return {
      rows: visible,
      checked: shown,
      checkedCount: shown.length,
      enabledCount: enabled.length,
      allChecked: enabled.length > 0 && shown.length === enabled.length,
      someChecked: shown.length > 0 && shown.length < enabled.length,
    };
  }
}
