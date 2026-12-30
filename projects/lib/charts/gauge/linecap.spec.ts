/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, themeSheet } from '../../themes/spec-theme';

describe('the ends of a dial', () => {
  it('are round on a gauge until a theme says otherwise', () => {
    expect(declared('charts/gauge', '.wr-gauge').get('--wr-gauge-linecap')).toBe('round');
    expect(declared('charts/gauge', '.wr-gauge__track, .wr-gauge__value').get('stroke-linecap')).toBe(
      'var(--wr-gauge-linecap)'
    );
  });

  it.each(['beckston', 'brockinger', 'howlivan', 'imhof', 'kare', 'rodkovsky', 'tufte'])(
    'are cut square in %s, on the gauge and on the knob',
    name => {
      const theme = themeSheet(name);

      expect(theme.of('.wr-gauge').get('--wr-gauge-linecap')).toBe('butt');
      if (['brockinger', 'kare', 'rodkovsky'].includes(name)) {
        expect(theme.of('.wr-knob').get('--wr-knob-linecap')).toBe('butt');
      }
    }
  );
});
