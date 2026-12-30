/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

/** jsdom does not weigh specificity, so these read the selectors: one class beats the element of a reset. */
const css = compileSass(`@use 'input/styles' as input;\n@use 'select/styles' as select;`);

describe('the weight of a read-only value', () => {
  it.each([
    [/\n:where\(\.wr-input\)\[readonly\] \{\s*font-weight: var\(--wr-input-font-weight\);/],
    [/\n:where\(\.wr-select--readonly\) \.wr-select__trigger \{\s*font-weight: var\(--wr-select-font-weight\);/],
  ])('outranks a reset: %s', rule => expect(css).toMatch(rule), COMPILE_TIMEOUT);
});
