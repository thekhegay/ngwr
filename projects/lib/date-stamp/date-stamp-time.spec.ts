import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the date stamp time size', () => {
  const css = compileSass(`@use 'date-stamp/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

  it('sits one text step below the date', () => {
    const block = [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)]
      .filter(([, list]) => list!.trim() === '.wr-date-stamp')
      .map(([, , decls]) => decls)
      .join('\n');
    expect(block).toMatch(/--wr-date-stamp-time-font-size: max\(var\(--wr-text-2xs\), calc\(1em - 0\.125rem\)\)/);
  });
});
