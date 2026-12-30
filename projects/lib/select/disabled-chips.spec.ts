/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

const css = compileSass(`@use 'select/styles';`);

describe('the chips of a disabled select', () => {
  it(
    'are muted and have no remove control',
    () => {
      document.body.innerHTML =
        '<div class="wr-select wr-select--disabled"><span class="wr-select__chip">' +
        '<span class="wr-select__chip-remove"></span></span></div>';
      const declared = (selector: string): Map<string, string> =>
        matchedDeclarations(css, document.querySelector(selector)!);

      expect(declared('.wr-select__chip').get('--wr-select-chip-color')).toBe('var(--wr-color-on-surface-muted)');
      expect(declared('.wr-select__chip').get('filter')).toBe('grayscale(1)');
      // Read off the selector: it outweighs the later rule that shows the control.
      expect(css).toMatch(/\.wr-select--disabled \.wr-select__chip-remove \{\s*display: none;/);
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );
});

describe('the input of a tag select nothing can be typed into', () => {
  it(
    'takes no line of its own beside the chips',
    () => {
      // Read off the selectors: they outweigh the later rule that sizes the input.
      expect(css).toMatch(
        /\.wr-select--disabled \.wr-select__chip ~ \.wr-select__tag-input,\s*\.wr-select--readonly \.wr-select__chip ~ \.wr-select__tag-input \{\s*flex: 1 1 0;/
      );
    },
    COMPILE_TIMEOUT
  );
});
