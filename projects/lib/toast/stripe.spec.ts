/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, themeSheet } from '../themes/spec-theme';

describe('the stripe of a toast', () => {
  it('is 3px wide until a theme says otherwise', () => {
    const toast = declared('toast', '.wr-toast');

    expect(toast.get('--wr-toast-stripe-width')).toBe('3px');
    expect(toast.get('border-inline-start-width')).toBe('var(--wr-toast-stripe-width)');
  });

  it('closes the frame of a ratzlaff note on the start side too', () => {
    const toast = themeSheet('ratzlaff').of('.wr-toast');

    expect(toast.get('--wr-toast-stripe')).toBe(toast.get('--wr-toast-border'));
    expect(toast.get('--wr-toast-stripe-width')).toBe('1px');
  });
});
