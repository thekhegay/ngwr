/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { type Provider, isDevMode } from '@angular/core';

import { WrIconRegistry } from '../icon-registry';
import { WR_ICONS } from '../tokens';
import type { WrIconDef } from '../types';
import { validateIcon } from '../utils';

/**
 * Registers a set of icons for use by `<wr-icon>`.
 *
 * Can be called multiple times — each call adds to the registry.
 * Works at both the application root and at the component level,
 * so a feature module or a single component can bring its own icons
 * without polluting the global config. A registration on the component that
 * opens a dialog, toast, drawer or window is not seen by the content it opens:
 * register those icons in the application config, or on the opened component.
 *
 * In dev mode, each icon is validated for common issues (missing
 * `viewBox`, malformed root). Validation is dropped from production
 * builds via `isDevMode()` tree-shaking, and it is a rendering check rather
 * than a security one — see {@link validateIcon}.
 *
 * Icon `data` is treated as **untrusted** at render: `<wr-icon>` rebuilds the
 * glyph from an allowlist instead of writing the string to `innerHTML`, so a
 * set fetched at runtime or supplied by a tenant cannot execute in the app's
 * origin. Dev mode names anything the allowlist removed.
 *
 * @example
 * ```ts
 * // App-level registration, from the app's own `lucide` install.
 * import { Home, Settings, User } from 'lucide';
 * import { wrLucideIcons, provideWrIcons } from 'ngwr/icon';
 *
 * export const appConfig: ApplicationConfig = {
 *   providers: [provideWrIcons(wrLucideIcons({ home: Home, user: User, settings: Settings }))],
 * };
 * ```
 *
 * @example
 * ```ts
 * // Component-level registration, from raw SVG. `wrSvgIcon` names the glyph;
 * // the name is what `<wr-icon name="…">` looks up.
 * import { WrIcon, provideWrIcons, wrSvgIcon } from 'ngwr/icon';
 *
 * const BRAND = '<svg viewBox="0 0 24 24"><path d="M4 12h16" /></svg>';
 *
 * @Component({
 *   selector: 'ngwr-header',
 *   imports: [WrIcon],
 *   providers: [provideWrIcons([wrSvgIcon('brand', BRAND)])],
 *   template: `<wr-icon name="brand" />`,
 * })
 * export class HeaderComponent {}
 * ```
 */
export function provideWrIcons(icons: WrIconDef[]): Provider[] {
  if (isDevMode()) {
    for (const icon of icons) validateIcon(icon);
  }
  return [
    { provide: WR_ICONS, useValue: icons, multi: true },
    // A registry link per registering level. Angular does not merge `multi`
    // providers across injectors, so without this chain an element-level
    // registration would shadow everything registered above it instead of
    // adding to it.
    WrIconRegistry,
  ];
}
