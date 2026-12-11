/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { InjectionToken } from '@angular/core';

import type { WrBottomNavRoutingAdapter } from '../types';

/**
 * Token a `<wr-bottom-nav>` reads to render and match items that carry a
 * `url`. Provided by `WrBottomNavRouting` from `ngwr/bottom-nav/router`; absent
 * by default, which keeps `@angular/router` out of an app that links by `href`.
 */
export const WR_BOTTOM_NAV_ROUTING = new InjectionToken<WrBottomNavRoutingAdapter>('WR_BOTTOM_NAV_ROUTING');
