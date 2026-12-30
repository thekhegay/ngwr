/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { InjectionToken } from '@angular/core';

/** What a theme name may hold: it lands in an attribute and in storage. */
const THEME_NAME = /^[a-z0-9][a-z0-9-]*$/i;

/** Mode the user explicitly selected. `auto` follows `prefers-color-scheme`. */
export type WrThemeMode = 'light' | 'dark' | 'auto';

/** Resolved scheme — what is actually on screen. */
export type WrResolvedTheme = 'light' | 'dark';

/**
 * A theme by name. Thirteen ship with the library, `ramsive` as
 * `ngwr/themes/ramsive`, `brockinger` as `ngwr/themes/brockinger`,
 * `rodkovsky` as `ngwr/themes/rodkovsky`, `danneburn` as
 * `ngwr/themes/danneburn`, `tanakoike` as `ngwr/themes/tanakoike`,
 * `beckston` as `ngwr/themes/beckston`, `ratzlaff` as
 * `ngwr/themes/ratzlaff`, `kare` as `ngwr/themes/kare`, `tufte` as
 * `ngwr/themes/tufte`, `yamaeda` as `ngwr/themes/yamaeda`, `imhof` as `ngwr/themes/imhof`, `howlivan` as `ngwr/themes/howlivan` and `oxendrup` as `ngwr/themes/oxendrup`; any other string names a theme of the app's own.
 */
export type WrThemeName =
  | 'ramsive'
  | 'brockinger'
  | 'rodkovsky'
  | 'danneburn'
  | 'tanakoike'
  | 'beckston'
  | 'ratzlaff'
  | 'kare'
  | 'tufte'
  | 'yamaeda'
  | 'imhof'
  | 'howlivan'
  | 'oxendrup'
  | (string & {});

/**
 * The attribute {@link WrTheme} writes a theme's name to, on `<html>`. A theme
 * stylesheet scopes its rules to it, so the attribute is the whole switch.
 */
export const WR_THEME_ATTRIBUTE = 'data-wr-theme';

/**
 * Configuration for {@link WrTheme}. Nothing has to provide it — the token
 * defaults to {@link DEFAULT_WR_THEME_CONFIG} — and an app that wants another
 * default mode or storage key passes it to `withTheme()`.
 *
 * A non-`auto` `defaultMode` is applied when {@link WrTheme} is created, which
 * `withTheme()` does at boot; ship `wrThemePrePaintScript()` with the same
 * options to apply it before first paint as well.
 *
 * @example
 * ```ts
 * provideWr(withTheme({ storageKey: 'my-app-theme' }))
 * ```
 */
export interface WrThemeConfig {
  /** Initial mode used when no persisted value is present. @default 'auto' */
  readonly defaultMode: WrThemeMode;
  /** localStorage key for persistence. Set to `null` to disable persistence. @default 'wr-theme' */
  readonly storageKey: string | null;
  /**
   * Theme applied when none is persisted. `null` is the default look, with no
   * theme. The stylesheet has to be loaded: `@use 'ngwr/themes/ramsive'`.
   * @default null
   */
  readonly defaultName?: WrThemeName | null;
  /** localStorage key for the theme name. Set to `null` to disable persistence. @default 'wr-theme-name' */
  readonly nameStorageKey?: string | null;
}

export const DEFAULT_WR_THEME_CONFIG: WrThemeConfig = {
  defaultMode: 'auto',
  storageKey: 'wr-theme',
  defaultName: null,
  nameStorageKey: 'wr-theme-name',
};

/** Whether `value` can name a theme. */
export function isThemeName(value: unknown): value is WrThemeName {
  return typeof value === 'string' && THEME_NAME.test(value);
}

/**
 * Provides {@link WrThemeConfig}. Optional — the factory returns
 * {@link DEFAULT_WR_THEME_CONFIG}.
 *
 * Set it with `withTheme()`, which merges the fields you pass with the defaults
 * and creates {@link WrTheme} at boot. Provided by hand the token applies
 * nothing on its own: a stored choice or a non-`auto` `defaultMode` lands only
 * when the service is first injected. Ship `wrThemePrePaintScript()` with the
 * same options to apply the same choice before first paint and so prevent the
 * flash as well.
 *
 * @example
 * ```ts
 * import { provideWr } from 'ngwr';
 * import { withTheme } from 'ngwr/theme';
 *
 * providers: [provideWr(withTheme({ defaultMode: 'dark' }))]
 * ```
 */
export const WR_THEME_CONFIG = new InjectionToken<WrThemeConfig>('WR_THEME_CONFIG', {
  factory: (): WrThemeConfig => DEFAULT_WR_THEME_CONFIG,
});
