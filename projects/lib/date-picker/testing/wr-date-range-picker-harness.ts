/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { HarnessPredicate, type TestElement } from '@angular/cdk/testing';

import type { WrDateRangePickerMode } from 'ngwr/date-picker';

import type { WrDatePickerTimeFields, WrDateRangePickerEnd, WrDateRangePickerHarnessFilters } from './types';
import { WrDatePickerHarnessBase } from './wr-date-picker-harness-base';
import type { WrTimePanelHarness } from './wr-time-panel-harness';

/**
 * Test harness for `<wr-date-range-picker>` — two text fields over one range
 * calendar.
 *
 * A separate harness rather than a mode of {@link WrDatePickerHarness}, because
 * the DOM a spec has to reach is genuinely different: two fields with a separator
 * between them, and in `datetime` mode two time steppers instead of one. Every
 * call that could mean either field takes an explicit `'start'` / `'end'` — the
 * component's own bugs were nearly all "which end did that belong to", and a
 * harness that guessed would reproduce them.
 *
 * The popup, the calendar and the scoping work exactly as they do for the single
 * picker: a pane in the overlay container, addressed by the id the trigger
 * publishes as `aria-controls`.
 *
 * @example
 * ```ts
 * const period = await loader.getHarness(WrDateRangePickerHarness);
 *
 * await period.open();
 * await period.selectDay(14);
 * await period.selectDay(20);
 *
 * expect([await period.getStartText(), await period.getEndText()]).toEqual(['14.01.2025', '20.01.2025']);
 * ```
 *
 * @see https://ngwr.dev/guides/testing
 */
export class WrDateRangePickerHarness extends WrDatePickerHarnessBase {
  static hostSelector = 'wr-date-range-picker';

  /** Build a predicate that narrows the query. */
  static with(options: WrDateRangePickerHarnessFilters = {}): HarnessPredicate<WrDateRangePickerHarness> {
    return new HarnessPredicate(WrDateRangePickerHarness, options)
      .addOption('startText', options.startText, (harness, text) =>
        HarnessPredicate.stringMatches(harness.getStartText(), text)
      )
      .addOption('endText', options.endText, (harness, text) =>
        HarnessPredicate.stringMatches(harness.getEndText(), text)
      )
      .addOption('mode', options.mode, async (harness, mode) => (await harness.getMode()) === mode)
      .addOption('disabled', options.disabled, async (harness, disabled) => (await harness.isDisabled()) === disabled)
      .addOption('open', options.open, async (harness, open) => (await harness.isOpen()) === open);
  }

  protected readonly harnessName = 'WrDateRangePickerHarness';

  /** Which mode the picker is in, read from the `wr-date-range-picker--*` modifier. */
  async getMode(): Promise<WrDateRangePickerMode> {
    const host = await this.host();
    for (const mode of ['datetime', 'month', 'quarter', 'year'] as const) {
      if (await host.hasClass(`wr-date-range-picker--${mode}`)) return mode;
    }
    return 'date';
  }

  /** What the start field is showing — `''` while that end is unpicked. */
  async getStartText(): Promise<string> {
    return (await this.field('start')).getProperty<string>('value');
  }

  /** What the end field is showing — `''` while that end is unpicked. */
  async getEndText(): Promise<string> {
    return (await this.field('end')).getProperty<string>('value');
  }

  /** The glyph rendered between the two fields (`[separator]`, `'–'` by default). */
  async getSeparator(): Promise<string> {
    return (await this.locatorFor('.wr-date-range-picker__separator')()).text();
  }

  /** The placeholder of one field. */
  async getPlaceholder(end: WrDateRangePickerEnd): Promise<string> {
    return (await this.field(end)).getProperty<string>('placeholder');
  }

  /**
   * Type a date into the start field, replacing whatever is there.
   *
   * Ends typed out of order are NOT swapped here — the component settles the
   * ordering when the interaction is over, so call {@link blur} (or close the
   * popup) to see a normalised range.
   */
  async setStartText(text: string): Promise<void> {
    await this.type('start', text);
  }

  /** Type a date into the end field — see {@link setStartText} on ordering. */
  async setEndText(text: string): Promise<void> {
    await this.type('end', text);
  }

  /** Empty both fields, which clears the range, with or without the `clearable` button. */
  async clear(): Promise<void> {
    if (await this.isTypeable()) {
      await (await this.field('start')).clear();
      await (await this.field('end')).clear();
      return;
    }

    const button = await this.locatorForOptional('.wr-date-picker__clear')();
    if (button) return button.click();
    if ((await this.getStartText()) || (await this.getEndText())) {
      throw new Error(
        `${this.harnessName}.clear(): [typeable]="false" without [clearable] leaves nothing to clear with.`
      );
    }
  }

  /** Whether dates can be typed: `false` under `[typeable]="false"`. */
  async isTypeable(): Promise<boolean> {
    return (await (await this.field('start')).getAttribute('inputmode')) !== 'none';
  }

  /** Whether the picker refuses interaction. */
  async isDisabled(): Promise<boolean> {
    return (await this.host()).hasClass('wr-date-range-picker--disabled');
  }

  /**
   * Whether the fields refuse typing. Stricter than `<wr-date-picker>`: a
   * read-only range picker also refuses to open, since two fields over one
   * calendar leaves no reading of "untypeable" that still lets the grid rewrite
   * both ends.
   */
  async isReadonly(): Promise<boolean> {
    return (await this.field('start')).getProperty<boolean>('readOnly');
  }

  /** Move focus to one field. */
  async focus(end: WrDateRangePickerEnd): Promise<void> {
    return (await this.field(end)).focus();
  }

  /**
   * Blur one field. This is the moment an out-of-order range is put back in
   * order, and — when focus leaves the control rather than hopping to the other
   * end — the moment `touch` is emitted.
   */
  async blur(end: WrDateRangePickerEnd): Promise<void> {
    return (await this.field(end)).blur();
  }

  /** Whether one field currently has focus. */
  async isFocused(end: WrDateRangePickerEnd): Promise<boolean> {
    return (await this.field(end)).isFocused();
  }

  /**
   * One end's time stepper as `HH:MM`, plus `:SS` when `showSeconds` is on and
   * ` AM`/` PM` in 12-hour mode. `datetime` mode only.
   */
  async getTime(end: WrDateRangePickerEnd): Promise<string> {
    return (await this.timePanel(end)).getTimeText();
  }

  /** Type into one end's time stepper. Omitted fields are left alone. */
  async setTime(end: WrDateRangePickerEnd, fields: WrDatePickerTimeFields): Promise<void> {
    await (await this.timePanel(end)).setFields(fields);
  }

  /** Click one of an end's ▲ / ▼ buttons. Minutes and seconds move by `step`. */
  async stepTime(end: WrDateRangePickerEnd, unit: 'hours' | 'minutes' | 'seconds', direction: 1 | -1): Promise<void> {
    await (await this.timePanel(end)).step(unit, direction);
  }

  /** Flip one end between AM and PM. Throws in 24-hour mode, which has no such control. */
  async toggleMeridiem(end: WrDateRangePickerEnd): Promise<void> {
    await (await this.timePanel(end)).toggleMeridiem();
  }

  /**
   * The labels of the `[presets]` in the open popup, in the order they render —
   * empty when the picker has none.
   */
  async getPresets(): Promise<string[]> {
    return Promise.all((await this.presetButtons()).map(button => button.text()));
  }

  /**
   * The label of the preset marked `aria-pressed` — the one whose range equals
   * the value — or `null` when the value matches none.
   */
  async getActivePreset(): Promise<string | null> {
    for (const button of await this.presetButtons()) {
      if ((await button.getAttribute('aria-pressed')) === 'true') return button.text();
    }
    return null;
  }

  /**
   * Click a preset by its label. That commits the range and closes the popup.
   * Throws for a label the popup does not show, and for a preset the picker
   * disabled because it breaks `minDate` / `maxDate` or `minDays` / `maxDays`.
   */
  async selectPreset(label: string): Promise<void> {
    const buttons = await this.presetButtons();
    const labels = await Promise.all(buttons.map(button => button.text()));
    const button = buttons[labels.indexOf(label)];
    if (!button) {
      throw new Error(
        `${this.harnessName}.selectPreset(${JSON.stringify(label)}): no such preset. The popup shows ` +
          `${labels.length ? labels.map(shown => JSON.stringify(shown)).join(', ') : 'none'}.`
      );
    }
    if (await button.getProperty<boolean>('disabled')) {
      throw new Error(
        `${this.harnessName}.selectPreset(${JSON.stringify(label)}): the preset is disabled — its range breaks ` +
          'minDate / maxDate or minDays / maxDays.'
      );
    }

    await button.click();
  }

  private presetButtons(): Promise<TestElement[]> {
    return this.allInPanel('.wr-date-range-presets__item');
  }

  private async type(end: WrDateRangePickerEnd, text: string): Promise<void> {
    if (!(await this.isTypeable())) {
      throw new Error(`${this.harnessName}: [typeable]="false" refuses typed text. Pick from the popup.`);
    }
    const field = await this.field(end);
    await field.clear();
    // `sendKeys()` with an empty string throws — clearing was the whole request.
    if (text) await field.sendKeys(text);
  }

  /** The two fields are addressed by position, which is the order they render in. */
  private async field(end: WrDateRangePickerEnd): Promise<TestElement> {
    const fields = await this.locatorForAll('.wr-date-range-picker__input')();
    const field = fields[end === 'start' ? 0 : 1];
    if (!field) {
      throw new Error(`${this.harnessName}: no "${end}" field — the picker rendered ${fields.length} of them.`);
    }

    return field;
  }

  /**
   * One end's stepper. Both are mounted together in `datetime` mode, start first —
   * the group labels are localized, so position is the addressable thing.
   */
  private async timePanel(end: WrDateRangePickerEnd): Promise<WrTimePanelHarness> {
    const panels = await this.timePanels();
    if (panels.length === 0) {
      throw new Error(
        `${this.harnessName}: this popup has no time steppers — mode="date" renders a calendar only. Use ` +
          'mode="datetime".'
      );
    }

    const panel = panels[end === 'start' ? 0 : 1];
    if (!panel) {
      throw new Error(`${this.harnessName}: no "${end}" time stepper — the popup rendered ${panels.length}.`);
    }

    return panel;
  }
}
