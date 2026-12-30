/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { NgTemplateOutlet } from '@angular/common';
import { Component, type TemplateRef, ViewEncapsulation, computed, input, output, signal } from '@angular/core';

import { WrDropdown, WrDropdownMenu } from 'ngwr/dropdown';
import { useI18nFormatter, useI18nText } from 'ngwr/i18n';
import { WrPopover } from 'ngwr/popover';
import { wrIsComposing, wrCheckStyles, wrFoldSearchText } from 'ngwr/utils';

import type { WrTableColumnFilterContext, WrTableFilterItem } from './types';

/**
 * Bumped on every selection change, by EVERY filter.
 *
 * `items` belongs to the CONSUMER — the column definition hands the same array
 * back on every render — and a filter flips `selected` on those objects in
 * place. No signal sees a property mutation, so anything derived from it has to
 * be told. One counter for all instances rather than one each, because a column
 * definition is routinely shared: two tables over one `columns` object hold the
 * same objects, and a per-instance counter left the table that was not clicked
 * showing no badge over a panel with a ticked box.
 */
const selectionVersion = signal(0);

/** Tells every filter that `selected` was written on its items from outside, by the table's `state`. */
export function markFilterSelectionChanged(): void {
  selectionVersion.update(v => v + 1);
}

/**
 * Filter dropdown rendered in a filterable column's header.
 *
 * @internal — used internally by `<wr-table>`.
 */
@Component({
  selector: 'wr-table-filter',
  templateUrl: './table-filter.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-table-filter', '[class]': 'classes()' },
  imports: [NgTemplateOutlet, WrDropdown, WrDropdownMenu, WrPopover],
})
export class WrTableFilter {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('table');
  }

  /** Available filter options. */
  /** Accessible name of the filter trigger. Falls back to `table.filter`. */
  readonly filterLabel = input<string | null>(null);

  /**
   * The column this filter belongs to, for the trigger's accessible name.
   *
   * Without it every filter trigger in a header row announced the same
   * "Filter column", so a screen-reader user tabbing the row heard the same
   * button three times and could not tell which column each one narrowed. The
   * caret and the funnel sit beside the column title, so sighted readers had
   * the context all along; an `aria-label` REPLACES content, so nobody else did.
   */
  readonly column = input<string>('');

  /** Text shown when the search finds nothing. Falls back to `table.noMatches`. */
  readonly noMatchesLabel = input<string | null>(null);

  /**
   * Placeholder AND accessible name of the search box. Falls back to `table.search`.
   *
   * One string for both because the box has no visible label: the placeholder was
   * its only name, so a hard-coded literal left the control unnamed in every other
   * language rather than merely untranslated.
   */
  readonly searchLabel = input<string | null>(null);

  /** Label of the clear-selection button. Falls back to `table.reset`. */
  readonly resetLabel = input<string | null>(null);

  private readonly filterText = useI18nFormatter('table.filter', 'Filter {{column}}');

  // Trimmed: a filter used on its own has no column, and "Filter " with the
  // placeholder's trailing space is what a reader would otherwise hear.
  protected readonly resolvedFilterLabel = computed(
    () => this.filterLabel() ?? this.filterText({ column: this.column() }).trim()
  );
  protected readonly resolvedNoMatchesLabel = useI18nText(this.noMatchesLabel, 'table.noMatches', 'No matches');
  protected readonly resolvedSearchLabel = useI18nText(this.searchLabel, 'table.search', 'Search');
  protected readonly resolvedResetLabel = useI18nText(this.resetLabel, 'table.reset', 'Reset');

  /**
   * The values the column can be filtered by. Shown as a checkbox list, so pass
   * the distinct values rather than one entry per row.
   */
  readonly items = input.required<readonly WrTableFilterItem[]>();

  /** Fires whenever the selection changes. */
  readonly selectionChange = output<readonly WrTableFilterItem[]>();

  /** The `[wrTableColumnFilter]` template drawn in place of the checkbox list. */
  readonly template = input<TemplateRef<WrTableColumnFilterContext> | null>(null);

  /** The value of that filter, `null` while it is not set. */
  readonly value = input<unknown>(null);

  /** Fires when the template applies or clears its value. */
  readonly valueApplied = output<unknown>();

  private readonly apply = (value: unknown): void => this.valueApplied.emit(value);
  private readonly reset = (): void => this.valueApplied.emit(null);

  protected readonly context = computed<WrTableColumnFilterContext>(() => ({
    $implicit: this.value(),
    value: this.value(),
    apply: this.apply,
    reset: this.reset,
  }));

  protected readonly query = signal('');

  /** Filtered + selection-tracked view of items. */
  protected readonly visible = computed<WrTableFilterItem[]>(() => {
    const q = wrFoldSearchText(this.query().trim());
    const all = this.items();
    if (!q) return [...all];
    return all.filter(i => wrFoldSearchText(i.title).includes(q));
  });

  protected readonly selectedCount = computed(() => {
    if (this.template()) return this.value() === null ? 0 : 1;
    selectionVersion();
    return this.items().filter(i => i.selected).length;
  });

  /**
   * The trigger's name: the filter label, plus the count it shows once something
   * is selected. The count is visible text on the button, so leaving it out of
   * the name breaks WCAG 2.5.3 (Label in Name) for a speech-input user. Joined
   * with a comma, not wrapped in parentheses: axe reads `(1)` as a token that
   * does not contain `1`, measured in Chromium against axe-core 4.14.
   */
  protected readonly triggerName = computed(() => {
    const count = this.selectedCount();
    return count > 0 ? `${this.resolvedFilterLabel()}, ${count}` : this.resolvedFilterLabel();
  });

  protected readonly classes = computed(() => {
    const parts: string[] = [];
    if (this.selectedCount() > 0) parts.push('wr-table-filter--active');
    return parts.join(' ');
  });

  protected onSearchInput(event: Event): void {
    this.query.set((event.target as HTMLInputElement).value);
  }

  /**
   * Hands every key back to the input method while a conversion is open.
   *
   * The dropdown this panel lives in closes on Escape, and it hears the key from
   * CDK's overlay keyboard dispatcher — one listener on `<body>`, in the bubble
   * phase. So not acting is not enough: the event has to be stopped here, at the
   * field that owns the composition, or Escape cancels the reading AND takes the
   * whole filter panel with it. Nothing else in this component reads a key, so
   * stopping all of them during a conversion costs nothing.
   */
  protected onSearchKeydown(event: KeyboardEvent): void {
    if (wrIsComposing(event)) event.stopPropagation();
  }

  /** The button leaves the panel with the value, and would take the focus with it. */
  protected onValueReset(event: Event): void {
    (event.currentTarget as Element).closest<HTMLElement>('.cdk-overlay-pane')?.focus({ preventScroll: true });
    this.reset();
  }

  protected onToggle(item: WrTableFilterItem): void {
    item.selected = !item.selected;
    selectionVersion.update(v => v + 1);
    this.emitSelected();
  }

  protected onReset(event: Event): void {
    for (const item of this.items()) item.selected = false;
    // The button leaves with the selection. A key pressed on it goes on from the search.
    if ((event as MouseEvent).detail === 0) {
      const panel = (event.currentTarget as Element).closest('.wr-table-filter__panel');
      panel?.querySelector<HTMLElement>('.wr-table-filter__search')?.focus({ focusVisible: true });
    }
    selectionVersion.update(v => v + 1);
    this.selectionChange.emit([]);
  }

  private emitSelected(): void {
    this.selectionChange.emit(this.items().filter(i => i.selected));
  }
}
