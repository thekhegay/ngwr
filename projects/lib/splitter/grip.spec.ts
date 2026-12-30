/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { themeSheet } from '../themes/spec-theme';

describe('the grip of a splitter and of a resizable', () => {
  it.each(['brockinger', 'howlivan', 'tufte'])('is square in %s', name => {
    const theme = themeSheet(name);

    expect(theme.of('.wr-splitter').get('--wr-splitter-handle-radius')).toBe('0px');
    expect(theme.of('.wr-resizable').get('--wr-resizable-grip-radius')).toBe('0px');
  });
});
