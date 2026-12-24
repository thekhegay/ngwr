import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the input group affix padding', () => {
  const css = compileSass(`@use 'input/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const rules = [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)].map(([, list, decls]) => ({
    list: list.trim(),
    decls,
  }));
  const index = (pattern: RegExp): number => rules.findIndex(rule => pattern.test(rule.list));

  it.each([
    ['sm', 'sm'],
    ['lg', 'lg'],
  ])('follows a %s field', (size, step) => {
    const rule = rules[index(new RegExp(`^\\.wr-input-group:where\\(:has\\(>\\s*\\.wr-input--${size}\\)\\)$`))];
    expect(rule?.decls).toMatch(new RegExp(`--wr-input-group-padding-x: var\\(--wr-control-padding-x-${step}\\)`));
  });

  it('gives a pressed button the ink of its own fill', () => {
    const ink = (selector: string): string | undefined => rules.find(rule => rule.list === selector)?.decls;
    expect(ink('.wr-input-group__affix.wr-btn:active:not(.wr-btn--pressed)')).toContain('color: var(--wr-btn-color)');
    expect(ink('.wr-input-group__affix.wr-btn--pressed')).toContain('color: var(--wr-btn-pressed-color)');
  });

  it('leaves the pill padding to a rounded group', () => {
    const sm = index(/^\.wr-input-group:where\(:has\(>\s*\.wr-input--sm\)\)$/);
    const rounded = index(/^\.wr-input-group--rounded,/);
    expect(sm).toBeGreaterThan(-1);
    expect(rounded).toBeGreaterThan(sm);
  });
});
