/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

const css = compileSass(`@use 'event-calendar/styles';`);

describe('an event chip in a band', () => {
  it(
    'stands its text in the middle',
    () => {
      document.body.innerHTML = '<button class="wr-event-calendar__chip wr-event-calendar__chip--band"></button>';

      expect(matchedDeclarations(css, document.querySelector('button')!).get('align-items')).toBe('center');
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );
});
