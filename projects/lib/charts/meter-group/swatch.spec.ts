/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, sheet } from '../../themes/spec-theme';

const ENTRY = 'charts/meter-group';

describe('the key of a meter group', () => {
  it('is the dot of the shared legend, shape and all', () => {
    const own = sheet(ENTRY).filter(rule => rule.selector.includes('.wr-meter-group__swatch'));
    const dot = declared(ENTRY, '.wr-chart-legend__swatch--dot');

    expect(own).toEqual([]);
    expect(dot.get('width')).toBe('var(--wr-chart-legend-dot-width)');
    expect(dot.get('height')).toBe('var(--wr-chart-legend-dot-size)');
    expect(dot.get('border-radius')).toBe('var(--wr-chart-legend-dot-radius)');
  });

  it('starts as the 8px round dot', () => {
    const legend = declared(ENTRY, ':where(.wr-chart-legend)');

    expect(legend.get('--wr-chart-legend-dot-size')).toBe('0.5rem');
    expect(legend.get('--wr-chart-legend-dot-width')).toBe('var(--wr-chart-legend-dot-size)');
    expect(legend.get('--wr-chart-legend-dot-radius')).toBe('50%');
  });
});
