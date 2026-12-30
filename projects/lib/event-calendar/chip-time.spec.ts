/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared } from '../themes/spec-theme';

describe('the clock of a timed event', () => {
  it('ends in an ellipsis where the column is narrower than it', () => {
    const time = declared('event-calendar', '.wr-event-calendar__chip--time .wr-event-calendar__chip-time');

    expect(time.get('overflow')).toBe('hidden');
    expect(time.get('text-overflow')).toBe('ellipsis');
  });

  it('keeps one line', () => {
    expect(declared('event-calendar', '.wr-event-calendar__chip-time').get('white-space')).toBe('nowrap');
  });
});
