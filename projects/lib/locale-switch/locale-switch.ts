/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { Component, ViewEncapsulation, computed, inject, input } from '@angular/core';

import { WrI18n, useI18nText } from 'ngwr/i18n';
import { WrSegmented, type WrSegmentedOption, type WrSegmentedSize } from 'ngwr/segmented';
import { wrCheckStyles } from 'ngwr/utils';

/** A language named in itself, first letter in upper case: 'Русский', 'English'. The tag when the runtime knows no name. */
function ownName(locale: string): string {
  try {
    const name = new Intl.DisplayNames([locale], { type: 'language' }).of(locale);
    if (name) return name.charAt(0).toLocaleUpperCase(locale) + name.slice(1);
  } catch {
    // Not a tag the runtime knows.
  }
  return locale;
}

/**
 * A ready-made language switch over `WrI18n`: one `wr-segmented` segment per
 * locale of `availableLocales`, the active one picked, a press calling
 * `use()`.
 *
 * Each language is named in itself through `Intl.DisplayNames`, so the names
 * need no translation. `labels` replaces any of them, with a short code for
 * a header, say.
 *
 * @example
 * ```html
 * <wr-locale-switch />
 * <wr-locale-switch size="sm" [labels]="{ ru: 'RU', en: 'EN' }" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/locale-switch
 */
@Component({
  selector: 'wr-locale-switch',
  imports: [WrSegmented],
  templateUrl: './locale-switch.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-locale-switch', '[class.wr-locale-switch--block]': 'block()' },
})
export class WrLocaleSwitch {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('locale-switch');
  }

  /**
   * Text of a segment by locale, in place of the language's own name. A locale
   * it does not name keeps that name.
   *
   * @default {}
   */
  readonly labels = input<Readonly<Record<string, string>>>({});

  /** Control size, on the `--wr-control-*` contract. @default 'md' */
  readonly size = input<WrSegmentedSize>('md');

  /** Stretch the strip to the width of its parent. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /** Accessible name of the strip. Falls back to `localeSwitch.label`, then `'Language'`. */
  readonly ariaLabel = input<string | null>(null);

  private readonly i18n = inject(WrI18n);

  protected readonly locale = this.i18n.locale;
  protected readonly resolvedLabel = useI18nText(this.ariaLabel, 'localeSwitch.label', 'Language');

  protected readonly options = computed<readonly WrSegmentedOption<string>[]>(() => {
    const labels = this.labels();
    return this.i18n.available().map(locale => ({ value: locale, label: labels[locale] ?? ownName(locale) }));
  });

  protected pick(locale: string | null): void {
    if (locale) this.i18n.use(locale);
  }
}
