/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { coerceBooleanProperty } from '@angular/cdk/coercion';
import { Component, ViewEncapsulation, computed, inject, input } from '@angular/core';

import { useI18nText } from 'ngwr/i18n';
import { WrSegmented, type WrSegmentedOption, type WrSegmentedSize } from 'ngwr/segmented';
import { WrTheme, type WrThemeMode } from 'ngwr/theme';
import { wrCheckStyles } from 'ngwr/utils';

import type { WrThemeSwitchVariant } from './types';

/**
 * A ready-made switch over `WrTheme`: light and dark as a `wr-segmented`
 * strip, or one icon button with `variant="toggle"`.
 *
 * The strip shows the theme on screen, so a mode stored as `auto` still
 * marks one of the two. With `auto` it gets a third segment and shows the
 * stored mode instead. The labels follow `WrI18n`.
 *
 * The toggle is one button named "Dark theme" with `aria-pressed`. Its icon,
 * a moon on a light page and a sun on a dark one, is picked in CSS from the
 * colour scheme the page is painted in, so a prerendered page shows the right
 * one before the app wakes up.
 *
 * @example
 * ```html
 * <wr-theme-switch />
 * <wr-theme-switch auto size="sm" />
 * <wr-theme-switch variant="toggle" />
 * ```
 *
 * @see https://ngwr.dev/reference/components/theme-switch
 */
@Component({
  selector: 'wr-theme-switch',
  imports: [WrSegmented],
  templateUrl: './theme-switch.html',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'wr-theme-switch', '[class]': 'classes()' },
})
export class WrThemeSwitch {
  constructor() {
    if (typeof ngDevMode === 'undefined' || ngDevMode) wrCheckStyles('theme-switch');
  }

  /**
   * A strip of choices, or one icon button that flips light and dark.
   *
   * @default 'segmented'
   */
  readonly variant = input<WrThemeSwitchVariant>('segmented');

  /**
   * Add a third segment that follows the system. The strip then shows the
   * stored mode, not the theme on screen. The toggle ignores it.
   *
   * @default false
   */
  readonly auto = input(false, { transform: coerceBooleanProperty });

  /** Control size, on the `--wr-control-*` contract. @default 'md' */
  readonly size = input<WrSegmentedSize>('md');

  /** Stretch the strip to the width of its parent. The toggle ignores it. @default false */
  readonly block = input(false, { transform: coerceBooleanProperty });

  /**
   * Accessible name. Falls back to `themeSwitch.label` ('Theme') for the
   * strip and `themeSwitch.toggle` ('Dark theme') for the toggle.
   */
  readonly ariaLabel = input<string | null>(null);

  /** Text of the light segment. Falls back to `themeSwitch.light`, then `'Light'`. */
  readonly lightLabel = input<string | null>(null);

  /** Text of the dark segment. Falls back to `themeSwitch.dark`, then `'Dark'`. */
  readonly darkLabel = input<string | null>(null);

  /** Text of the system segment. Falls back to `themeSwitch.auto`, then `'System'`. */
  readonly autoLabel = input<string | null>(null);

  private readonly theme = inject(WrTheme);

  protected readonly resolvedLabel = useI18nText(this.ariaLabel, 'themeSwitch.label', 'Theme');
  protected readonly resolvedToggleLabel = useI18nText(this.ariaLabel, 'themeSwitch.toggle', 'Dark theme');
  private readonly resolvedLight = useI18nText(this.lightLabel, 'themeSwitch.light', 'Light');
  private readonly resolvedDark = useI18nText(this.darkLabel, 'themeSwitch.dark', 'Dark');
  private readonly resolvedAuto = useI18nText(this.autoLabel, 'themeSwitch.auto', 'System');

  protected readonly options = computed<readonly WrSegmentedOption<WrThemeMode>[]>(() => {
    const options: WrSegmentedOption<WrThemeMode>[] = [
      { value: 'light', label: this.resolvedLight() },
      { value: 'dark', label: this.resolvedDark() },
    ];
    if (this.auto()) options.push({ value: 'auto', label: this.resolvedAuto() });
    return options;
  });

  protected readonly value = computed<WrThemeMode>(() => (this.auto() ? this.theme.mode() : this.theme.resolved()));

  protected readonly dark = computed(() => this.theme.resolved() === 'dark');

  protected readonly classes = computed(() => {
    const parts = [`wr-theme-switch--${this.variant()}`];
    if (this.size() !== 'md') parts.push(`wr-theme-switch--${this.size()}`);
    if (this.block()) parts.push('wr-theme-switch--block');
    return parts.join(' ');
  });

  protected pick(mode: WrThemeMode | null): void {
    if (mode) this.theme.set(mode);
  }

  protected toggle(): void {
    this.theme.toggle();
  }
}
