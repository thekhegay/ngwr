/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';
import { themeSheet } from '../themes/spec-theme';

const css = compileSass(`@use 'tree/styles';`);

const THEMES = [
  'ramsive',
  'brockinger',
  'rodkovsky',
  'danneburn',
  'tanakoike',
  'beckston',
  'ratzlaff',
  'kare',
  'tufte',
  'yamaeda',
  'imhof',
  'howlivan',
  'oxendrup',
  'dreybass',
  'wisskho',
  'chaudring',
  'herkins',
];

describe('a tree in a field', () => {
  it(
    'takes the read-only fill of a select',
    () => {
      document.body.innerHTML = '<div class="wr-tree wr-tree--combobox wr-tree--readonly"></div>';

      expect(matchedDeclarations(css, document.querySelector('.wr-tree')!).get('--wr-tree-trigger-bg')).toBe(
        'var(--wr-color-fill-subtle)'
      );
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );

  it(
    'answers the pointer unless it is disabled, read-only or open',
    () => {
      // jsdom has no `:hover`.
      expect(css).toMatch(
        /:where\(\.wr-tree:not\(\.wr-tree--disabled, \.wr-tree--readonly, \.wr-tree--open\)\) \.wr-tree__trigger:hover[^{]*\{\s*border-color: var\(--wr-tree-trigger-border-hover\);/
      );
    },
    COMPILE_TIMEOUT
  );

  it.each(THEMES)(
    '%s says what its edge does under the pointer',
    theme => {
      const set = themeSheet(theme).themed.filter(rule => rule.selector.includes('.wr-tree--combobox'));

      expect(set.some(rule => rule.body.includes('--wr-tree-trigger-border-hover:'))).toBe(true);
    },
    COMPILE_TIMEOUT
  );
});
