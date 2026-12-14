/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import type { WrAction } from 'ngwr/utils';

/**
 * What `[wrPopconfirm]` runs on Confirm under `confirmAction`: a `wrAction()`,
 * read by its `status()`, or a function that returns a promise, where a
 * rejection is the failure.
 */
export type WrPopconfirmAction = (() => Promise<unknown>) | Pick<WrAction<void, unknown>, 'run' | 'status'>;
