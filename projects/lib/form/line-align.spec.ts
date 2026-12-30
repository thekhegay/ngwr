/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, themeSheet } from '../themes/spec-theme';

describe('the label line of a form field', () => {
  it('leaves its parts as they stand unless a theme asks', () => {
    const field = declared('form', '.wr-form-field');

    expect(field.get('--wr-form-field-line-align')).toBe('normal');
    expect(field.get('align-items')).toBe('var(--wr-form-field-line-align)');
    expect(field.get('align-content')).toBe('var(--wr-form-field-align)');
  });

  it.each(['beckston', 'ratzlaff', 'tanakoike'])('shares one baseline in %s', theme => {
    expect(themeSheet(theme).of('.wr-form-field').get('--wr-form-field-line-align')).toBe('baseline');
  });
});
