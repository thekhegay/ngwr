/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declared, themeSheet } from '../themes/spec-theme';

const PANELS = [
  ['dropdown', '.wr-dropdown-overlay', '> .wr-dropdown-menu'],
  ['popover', '.wr-popover-overlay', '> *'],
  ['popconfirm', '.wr-popconfirm-overlay', '> .wr-popconfirm'],
] as const;

describe('the outline of an overlay arrow', () => {
  it.each(PANELS)('is as wide as the hook says on a %s', (entry, pane, panel) => {
    const face = declared(entry, `${pane}--bottom ${panel}::after`);
    const square = declared(entry, `${pane} ${panel}::after`);

    expect(face.get('border-top')).toContain('var(--wr-overlay-arrow-border-width) solid');
    expect(face.get('border-left')).toContain('var(--wr-overlay-arrow-border-width) solid');
    // Pulled out by the width and grown with it: 6px and -4px at 1px.
    expect(face.get('top')).toBe('calc(-3px - var(--wr-overlay-arrow-border-width))');
    expect(square.get('width')).toBe('calc(6px + var(--wr-overlay-arrow-border-width) - 1px)');
  });

  it('is 1px until a theme says otherwise', () => {
    expect(declared('theme', ':root').get('--wr-overlay-arrow-border-width')).toBe('1px');
  });

  it.each([
    ['brockinger', ['2px', '2px', '2px']],
    ['danneburn', ['2px', '2px', '2px']],
    ['rodkovsky', ['3px', '3px', '3px']],
    ['tanakoike', ['2px', '2px', '3px']],
  ])('follows the frame of the panels of %s', (name, widths) => {
    const theme = themeSheet(name);
    const found = ['.wr-dropdown-menu', '.wr-popover-overlay > *', '.wr-popconfirm'].map(selector =>
      theme.of(selector).get('--wr-overlay-arrow-border-width')
    );

    expect(found).toEqual(widths);
  });
});
