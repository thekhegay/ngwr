/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import {
  Injectable,
  type ModelSignal,
  type Provider,
  type Signal,
  computed,
  effect,
  inject,
  signal,
  untracked,
} from '@angular/core';
import { transformedValue } from '@angular/forms/signals';

import { WrDateAdapter } from 'ngwr/date';
import { WR_FORM_FIELD, type WrFormFieldContext } from 'ngwr/form';
import { type WrI18nParams, useI18nFormatter } from 'ngwr/i18n';

import type { WrDateInputError } from '../types';

import type { WrRangeLimits } from './range-length';
import type { WrTimeBounds } from './time-bounds';

/** Per-picker live-region ids — see {@link WrDateInputField.statusId}. */
let statusUid = 0;

/**
 * The app's own sentence for one refusal key, or `undefined` when its catalog has
 * none. ngwr ships no error texts: an empty fallback is what a miss comes back as,
 * and it is dropped here so no reader is handed a blank string to announce. It
 * wraps the formatter rather than taking the key, so each key stays a literal at
 * its `useI18nFormatter` call, where the i18n spec reads it.
 */
function orNothing(format: (params?: WrI18nParams) => string): (params?: WrI18nParams) => string | undefined {
  return params => format(params) || undefined;
}

/** The constraints a typed date is held to — the same three the calendar disables days by. */
export interface WrDateInputBounds {
  readonly min: Date | null | undefined;
  readonly max: Date | null | undefined;
  readonly filter: ((date: Date) => boolean) | null;
}

/** Builds each kind of {@link WrDateInputError}, with its sentence when the app has one. */
export interface WrDateInputRefusals {
  /** The text does not read as a date in `format`. */
  unreadable(format: string): WrDateInputError;
  /** The same refusal for text no adapter format prints: `example` is what the field would have read. */
  unreadableAs(example: string): WrDateInputError;
  /**
   * Why `date` would be refused by `bounds`, or `null` when it would not be.
   *
   * With `end`, `date` is the first day of a period and `end` its last: the
   * period is refused only when every day in it is, which is when the calendar
   * disables its chip.
   */
  outOfBounds(date: Date, bounds: WrDateInputBounds, end?: Date): WrDateInputError | null;
  /** Why the time of day of `date` would be refused by `bounds`, or `null`. */
  outOfTime(date: Date, bounds: WrTimeBounds): WrDateInputError | null;
  /** Why `date` would be refused for closing a range of `days` days, or `null`. */
  outOfLength(date: Date, days: number, limits: WrRangeLimits): WrDateInputError | null;
}

/**
 * The refusals both pickers raise, from one place — the calendar, the single
 * picker and the range picker have to agree on what "refused" means, and the
 * message has to be the one `<wr-form-field>` would show for the same key.
 *
 * Must be called from an injection context.
 *
 * @internal
 */
export function useDateInputRefusals(pick?: () => WrDateAdapter<Date>): WrDateInputRefusals {
  const injected = inject<WrDateAdapter<Date>>(WrDateAdapter);
  const dates = pick ?? ((): WrDateAdapter<Date> => injected);
  // The `validation.*` keys a surrounding field reads too, so the message a picker
  // announces on its own and the one the field renders are one sentence, whichever
  // of the two ends up saying it. A refusal is raised either way; it carries a
  // `message` only when the app's catalog has the key.
  const formatText = orNothing(useI18nFormatter('validation.dateFormat', ''));
  const minText = orNothing(useI18nFormatter('validation.minDate', ''));
  const maxText = orNothing(useI18nFormatter('validation.maxDate', ''));
  const filterText = orNothing(useI18nFormatter('validation.dateFilter', ''));
  const minTimeText = orNothing(useI18nFormatter('validation.minTime', ''));
  const maxTimeText = orNothing(useI18nFormatter('validation.maxTime', ''));
  const minDaysText = orNothing(useI18nFormatter('validation.minDays', ''));
  const maxDaysText = orNothing(useI18nFormatter('validation.maxDays', ''));
  const clock = (time: number): string =>
    [Math.floor(time / 60), time % 60].map(part => String(part).padStart(2, '0')).join(':');

  return {
    unreadable(format) {
      // The 31st of December, at 18:45: a day past 12 cannot be mistaken for a month,
      // so the example shows the ORDER of the fields as well as their separators —
      // which is the whole question for someone typing `07.09.1994` into a field
      // that reads `9/7/1994`. The year is the current one so it never looks stale.
      const adapter = dates();
      const reference = adapter.setTime(adapter.createDate(adapter.getYear(adapter.today()), 11, 31), 18, 45, 0);
      const example = adapter.format(reference, format);
      return { kind: 'dateFormat', example, message: formatText({ example }) };
    },
    unreadableAs(example) {
      return { kind: 'dateFormat', example, message: formatText({ example }) };
    },
    outOfBounds(date, { min, max, filter }, end = date) {
      const adapter = dates();
      if (min && adapter.compareDate(end, min) < 0) return { kind: 'minDate', date, min, message: minText() };
      if (max && adapter.compareDate(date, max) > 0) return { kind: 'maxDate', date, max, message: maxText() };
      if (filter) {
        let day = date;
        while (!filter(day)) {
          if (adapter.compareDate(day, end) >= 0) return { kind: 'dateFilter', date, message: filterText() };
          day = adapter.addDays(day, 1);
        }
      }
      return null;
    },
    outOfTime(date, { min, max }) {
      const time = dates().getHours(date) * 60 + dates().getMinutes(date);
      if (min !== null && time < min) {
        const minTime = clock(min);
        return { kind: 'minTime', date, minTime, message: minTimeText({ minTime }) };
      }
      if (max !== null && time > max) {
        const maxTime = clock(max);
        return { kind: 'maxTime', date, maxTime, message: maxTimeText({ maxTime }) };
      }
      return null;
    },
    outOfLength(date, days, { min, max }) {
      if (min !== null && days < min) {
        return { kind: 'minDays', date, minDays: min, message: minDaysText({ minDays: min }) };
      }
      if (max !== null && days > max) {
        return { kind: 'maxDays', date, maxDays: max, message: maxDaysText({ maxDays: max }) };
      }
      return null;
    },
  };
}

/**
 * Hands the picker's refusals to the form it is bound to, so a refused entry makes
 * the FORM invalid rather than only the field's border.
 *
 * Angular's `transformedValue` is the public way a custom control reports parse
 * errors: bound with `[formField]` they join the field's errors, and bound with
 * `[formControl]`, `formControlName` or `[(ngModel)]` they become a validator on
 * the control. It is used here for that channel ONLY. The picker keeps its own text
 * model — the echo guard, and the range picker's per-end ordering, are older and
 * pinned — so `parse` never returns a `value`, which Angular documents as leaving the
 * model untouched.
 *
 * The returned function reports the picker's WHOLE current list, every time. The form
 * hears it from the keystroke — the picker's own wait for Enter or blur is about what
 * it shows, and a form whose validity lagged the text in its field could submit the old
 * value under text nobody meant.
 *
 * Angular's copy does not simply hold what was reported. It is a `linkedSignal` over the
 * model, so ANY model write clears it, and a form reset clears it without a model write
 * at all:
 *
 * - a write of the picker's own is followed by a report of its own, synchronously — the
 *   range picker committing one end while the other still holds refused text is the
 *   case that needs it;
 * - a write from outside replaces the text a refusal was about, and the picker reports
 *   its emptied list;
 * - what is left is a reset (`FormControl.reset()`, a Signal Forms field's `reset()`):
 *   the raw signal moved while the model did not. Angular has thrown the error away, and
 *   `onReset` is where the picker throws away the text it was about.
 *
 * Unbound, nothing resets it and it costs a signal and an effect.
 *
 * Must be called from an injection context.
 *
 * @internal
 */
export function useFormParseErrors<T>(
  value: ModelSignal<T>,
  onReset: () => void
): (errors: readonly WrDateInputError[]) => void {
  const channel = transformedValue<T, readonly WrDateInputError[]>(value, {
    parse: errors => ({ error: errors.length ? errors : undefined }),
    format: () => [],
  });

  /** What the raw signal held after the last report, and the model it was reported against. */
  let held: readonly WrDateInputError[] = untracked(channel);
  let against: T = untracked(value);

  const report = (errors: readonly WrDateInputError[]): void => {
    channel.set(errors);
    held = untracked(channel);
    against = untracked(value);
  };

  effect(() => {
    const now = channel();
    untracked(() => {
      if (now === held) return;
      held = now;
      if (Object.is(value(), against)) onReset();
      against = value();
    });
  });

  return report;
}

/**
 * What a picker's own text input sees as its `<wr-form-field>`: the real field, with
 * the refusal on show added to it. Provided per picker, and handed to the input
 * through `viewProviders`.
 *
 * `wrInput` writes `aria-invalid` and `aria-describedby` from the field it injects, and
 * a second binding on either attribute leaves it holding whichever wrote last — so
 * the picker cannot bind them beside `wrInput` while a field is there. It stands
 * between the two instead. The input then reads ONE state: invalid when the field
 * has an error OR the picker is showing a refusal, and described by the field's
 * message together with the picker's own reason while the field is not yet saying it.
 *
 * "Not yet" is ordinary rather than rare. A refusal reaches a bound form as a parse
 * error, and `<wr-form-field>` shows an error only once its control is touched or
 * dirty; a reactive `FormControl` learns of it through `updateValueAndValidity` with
 * `emitEvent: false`, which the field does not hear until the control's next event.
 * Until the field says it, the picker does — so a refusal the app has words for is
 * never silent, whichever of the two ends up announcing it. One it has no words for
 * is still invalid, and points at nothing: an empty live region describes nothing.
 *
 * With no field around the picker, there is nothing to stand between and `context` is
 * `null`: the input's `wrInput` then writes neither attribute, and the picker binds
 * them itself.
 *
 * @internal
 */
@Injectable()
export class WrDateInputField {
  /** The surrounding `<wr-form-field>` — skipping the picker's own node, whose view it is providing for. */
  readonly outer = inject(WR_FORM_FIELD, { optional: true, skipSelf: true });

  /** Id of the picker's live region, which doubles as the reason `aria-describedby` points at. */
  readonly statusId = `wr-date-picker-status-${++statusUid}`;

  private readonly source = signal<Signal<WrDateInputError | null> | null>(null);

  /** The refusal on show for the input the field describes — the only input, or a range's start. */
  readonly described = computed(() => this.source()?.() ?? null);

  /**
   * Hand over the signal holding that refusal. Called from the picker's constructor:
   * this service is built before the component it serves, so it cannot read the
   * component's state at its own construction.
   */
  describe(source: Signal<WrDateInputError | null>): void {
    this.source.set(source);
  }

  /**
   * Whether the field has this kind of error showing, and so renders whatever copy
   * exists for it. That is the picker's own sentence when it has one: the field
   * reads an error's `message` first, and the refusal it reads is this one.
   */
  saysAlready(error: WrDateInputError): boolean {
    return this.outer?.errorKeys().includes(error.kind) ?? false;
  }

  readonly context: WrFormFieldContext | null = this.outer ? this.wrap(this.outer) : null;

  private wrap(outer: WrFormFieldContext): WrFormFieldContext {
    return {
      controlId: outer.controlId,
      adoptControlId: id => outer.adoptControlId(id),
      labelId: outer.labelId,
      hintId: outer.hintId,
      required: outer.required,
      errorKeys: computed(() => {
        const keys = outer.errorKeys();
        const own = this.described();
        return own && !keys.includes(own.kind) ? [...keys, own.kind] : keys;
      }),
      describedBy: computed(() => {
        const own = this.described();
        const speaks = own?.message && !this.saysAlready(own);
        const ids = [outer.describedBy(), speaks ? this.statusId : null].filter(Boolean);
        return ids.length ? ids.join(' ') : null;
      }),
    };
  }
}

/**
 * The view half of {@link WrDateInputField}: what the picker's own template sees as
 * its field. A VIEW provider, so it reaches the text inputs the picker renders and
 * never content projected into it; the host half is `WrDateInputField` itself, in
 * the component's `providers`.
 *
 * @internal
 */
export const WR_DATE_INPUT_FIELD_VIEW_PROVIDER: Provider = {
  provide: WR_FORM_FIELD,
  useFactory: () => inject(WrDateInputField).context,
};
