/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { InjectionToken } from '@angular/core';

import type { WrSegmentedRoutingAdapter } from '../types';

/**
 * Token a `<wr-segmented>` reads to render and match options that carry a
 * `url`. Provided by `WrSegmentedRouting` from `ngwr/segmented/router`; absent
 * by default, which keeps `@angular/router` out of an app that does not route.
 */
export const WR_SEGMENTED_ROUTING = new InjectionToken<WrSegmentedRoutingAdapter>('WR_SEGMENTED_ROUTING');
