import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

/** The declarations of the forced-colors blocks of `entry`, as `selector{body}` strings. */
const forcedRules = (entry: string): string[] => {
  const css = compileSass(`@use '${entry}/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules: string[] = [];
  for (const block of css.matchAll(/@media \(forced-colors: active\)\s*\{([\s\S]*?\})\s*\}/g)) {
    for (const rule of block[1].matchAll(/([^{}]+)\{([^}]*)\}/g)) {
      rules.push(`${rule[1].trim()}{${rule[2].replace(/\s+/g, ' ')}}`);
    }
  }
  return rules;
};

/** Each row: the selector that must be redrawn, and a declaration it must carry. */
const CASES: readonly [entry: string, selector: string, declaration: RegExp][] = [
  ['switch', '.wr-switch__track', /outline: 1px solid CanvasText/],
  ['switch', '.wr-switch__thumb', /background: CanvasText/],
  ['switch', '.wr-switch--checked .wr-switch__track', /background: Highlight/],
  ['switch', '.wr-switch--checked .wr-switch__thumb', /background: HighlightText/],
  ['radio', '.wr-radio__dot::after', /background: Highlight/],
  ['segmented', '.wr-segmented__thumb', /background: Highlight/],
  ['segmented', '.wr-segmented__option--selected', /color: HighlightText/],
  ['carousel', '.wr-carousel__dot', /border: 1px solid ButtonText/],
  ['carousel', '.wr-carousel__dot--active', /background: Highlight/],
  ['slider', '.wr-slider__track', /outline: 1px solid CanvasText/],
  ['slider', '.wr-slider__fill', /background: Highlight/],
  ['sidebar', '.wr-sidebar__list .wr-sidebar__row--active::before', /background: Highlight/],
  ['tabs', '.wr-tabs__tab.wr-tabs__tab--active', /border-bottom-color: Highlight/],
  [
    'tabs',
    '.wr-tabs--vertical > :where(.wr-tabs__strip) > .wr-tabs__tab.wr-tabs__tab--active',
    /border-inline-end-color: Highlight/,
  ],
  ['segmented', '.wr-segmented--mounted .wr-segmented__thumb', /transition: none/],
  ['calendar', '.wr-calendar__day--selected', /background: Highlight/],
  [
    'calendar',
    '.wr-calendar__day--today:not(.wr-calendar__day--selected):not(:focus-visible)',
    /outline: 1px solid CanvasText/,
  ],
];

describe('selected states under forced colors', () => {
  for (const [entry, selector, declaration] of CASES) {
    it(`${entry} redraws ${selector}`, () => {
      const rule = forcedRules(entry).find(r => r.startsWith(`${selector}{`));
      expect(rule, `no forced-colors rule for ${selector}`).toBeDefined();
      expect(rule).toMatch(declaration);
    });
  }
});
