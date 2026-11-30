import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the select chip sizes', () => {
  const css = compileSass(`@use 'select/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const body = (selector: string): string =>
    [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)]
      .filter(([, list]) => list.split(',').some(part => part.trim() === selector))
      .map(([, , decls]) => decls)
      .join('\n');

  it('shrinks the chip text in a small select', () => {
    expect(body('.wr-select--sm')).toMatch(/--wr-select-chip-font-size: var\(--wr-text-xs\)/);
  });

  it('keeps a chip one trigger line tall at every size', () => {
    const base = body('.wr-select');
    expect(base).toMatch(/--wr-select-chip-padding-block: 0;/);
    expect(base).toMatch(/--wr-select-chip-line-height: var\(--wr-select-line-height\)/);
    expect(base).toMatch(/--wr-select-chip-font-size: var\(--wr-text-sm\)/);
    for (const size of ['.wr-select--sm', '.wr-select--lg']) {
      expect(body(size)).not.toMatch(/--wr-select-chip-(?:padding-block|line-height)/);
    }
    expect(body('.wr-select__tag-input')).toMatch(/padding: 0 var\(--wr-select-tag-input-padding\)/);
  });

  it('lets the touch chip hooks win over the size', () => {
    expect(body('.wr-select__chip')).toMatch(/--wr-select-chip-padding-block: var\(--wr-space-sm\)/);
  });
});
