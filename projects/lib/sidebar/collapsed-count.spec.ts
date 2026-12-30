/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

const css = compileSass(`@use 'sidebar/styles';`);

describe('the count of a sidebar as icons', () => {
  it(
    'stands at the corner of the row, not of the first grid line',
    () => {
      document.body.innerHTML = '<div class="wr-sidebar--collapsed"><span class="wr-sidebar__end"></span></div>';

      const declared = matchedDeclarations(css, document.querySelector('span')!);

      expect(declared.get('grid-area')).toBe('auto');
      expect(declared.get('inset-block-start')).toBe('0');
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );
});
