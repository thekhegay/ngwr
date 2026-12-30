/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';
import { themeSheet } from '../themes/spec-theme';

const css = compileSass(`@use 'form/styles';`);

const MARKED = [
  ['wr-input', '--wr-input-border'],
  ['wr-textarea', '--wr-textarea-border'],
  ['wr-input-group', '--wr-input-group-border'],
  ['wr-select', '--wr-select-border'],
  ['wr-cascader', '--wr-cascader-border'],
  ['wr-tree', '--wr-tree-trigger-border'],
  ['wr-input-otp', '--wr-input-otp-border'],
  ['wr-checkbox', '--wr-checkbox-border'],
  ['wr-radio', '--wr-radio-border'],
] as const;

describe('wr-form-item with an error', () => {
  it.each(MARKED)(
    'draws the edge of %s in danger',
    (block, hook) => {
      document.body.innerHTML = `<div class="wr-form-item wr-form-item--error"><div class="${block}"></div></div>`;

      expect(matchedDeclarations(css, document.querySelector(`.${block}`)!).get(hook)).toBe('var(--wr-color-danger)');
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );

  it.each(['input-group', 'select', 'cascader', 'tree--combobox', 'input-otp'])(
    'keeps it in ramsive, which clears the edge of %s',
    block => {
      const rule = themeSheet('ramsive').of(`.wr-form-item--error .wr-${block}`);

      expect([...rule.values()]).toContain('var(--wr-color-danger)');
    },
    COMPILE_TIMEOUT
  );
});
