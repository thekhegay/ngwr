/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';
import { themeSheet } from '../themes/spec-theme';

const css = compileSass(`@use 'pagination/styles';`);

describe('a pagination arrow', () => {
  it(
    'is centred in the box, off the text baseline',
    () => {
      document.body.innerHTML = '<div class="wr-pagination__nav-btn"><span class="wr-btn__label"></span></div>';

      expect(matchedDeclarations(css, document.querySelector('span')!).get('display')).toBe('flex');
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );

  it(
    'keeps off the lift rodkovsky gives its capitals',
    () => {
      const arrow = themeSheet('rodkovsky').of('.wr-pagination .wr-pagination__nav .wr-pagination__nav-btn.wr-btn');

      expect(arrow.get('--wr-btn-label-shift')).toBe('calc(0px * var(--wr-rodkovsky-lift))');
    },
    COMPILE_TIMEOUT
  );
});
