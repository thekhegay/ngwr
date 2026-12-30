/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, sheet } from '../themes/spec-theme';

const AFTER_CHOSEN = '.wr-segmented__option--selected + .wr-segmented__option';

describe('the rule between two segments', () => {
  it('gives way after the chosen one, keeping its width', () => {
    expect(declared('segmented', AFTER_CHOSEN)).toEqual(new Map([['border-inline-start-color', 'transparent']]));
  });

  it('is declared after the divider, which has the same weight', () => {
    const order = sheet('segmented').map(rule => rule.selector);

    expect(order.indexOf(AFTER_CHOSEN)).toBeGreaterThan(order.indexOf('.wr-segmented__option + .wr-segmented__option'));
  });
});
