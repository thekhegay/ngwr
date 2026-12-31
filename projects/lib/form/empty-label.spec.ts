/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

/** A flex gap counts an empty box, so a control with no words would end in blank space. */
describe.each(['switch', 'checkbox', 'radio'])('the words of a %s', control => {
  const css = compileSass(`@use '${control}/styles';`);
  const display = (words: string): string | undefined => {
    document.body.innerHTML = `<span class="wr-${control}__text">${words}</span>`;
    const value = matchedDeclarations(css, document.querySelector('span')!).get('display');
    document.body.replaceChildren();
    return value;
  };

  it(
    'take no room when there are none',
    () => {
      expect(display('')).toBe('none');
      expect(display('<!---->')).toBe('none');
      expect(display('Remember me')).toBeUndefined();
    },
    COMPILE_TIMEOUT
  );
});
