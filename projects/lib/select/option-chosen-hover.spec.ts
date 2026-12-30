/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

/** jsdom has no `:hover`, so these read selectors, where specificity is the point. */
const css = compileSass(`@use 'select/styles';\n@use 'cascader/styles/rules';`).replace(/\/\*[\s\S]*?\*\//g, '');

/** The last background a rule of this exact selector paints. */
function background(selector: string): string | undefined {
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, list]) => list.split(',').some(part => part.trim().replace(/\s+/g, ' ') === selector))
    .map(([, , body]) => /(?:^|[;\s])background:\s*([^;]+);/.exec(body)?.[1])
    .filter(Boolean)
    .pop();
}

describe('a chosen row under the pointer', () => {
  it(
    'keeps the fill of a chosen option',
    () => {
      expect(background('.wr-option--selected:hover')).toBe('var(--wr-option-selected-bg)');
      expect(css.indexOf('.wr-option--selected:hover')).toBeGreaterThan(css.indexOf('.wr-option:hover'));
      expect(css.indexOf('.wr-option--disabled:hover')).toBeGreaterThan(css.indexOf('.wr-option--selected:hover'));
    },
    COMPILE_TIMEOUT
  );

  it(
    'keeps the fill of a chosen or open cascader row',
    () => {
      expect(background('.wr-cascader-panel .wr-cascader__opt--active:hover')).toBe('var(--wr-cascader-opt-active-bg)');
    },
    COMPILE_TIMEOUT
  );
});
