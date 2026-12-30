/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

const css = compileSass(`@use 'badge/styles';`);

describe('a badge dot', () => {
  it.each([
    ['wr-badge wr-badge--dot', 'var(--wr-color-on-surface-muted)'],
    ['wr-badge wr-badge--dot wr-badge--danger', 'var(--wr-color-danger)'],
    ['wr-badge', 'var(--wr-color-fill)'],
  ])(
    'with the classes "%s" fills with %s',
    (classes, fill) => {
      document.body.innerHTML = `<span class="${classes}"></span>`;

      expect(matchedDeclarations(css, document.querySelector('span')!).get('--wr-badge-bg')).toBe(fill);
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );
});
