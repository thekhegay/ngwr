import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the pagination ellipsis size', () => {
  const css = compileSass(`@use 'pagination/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  /** Every declaration of the rules whose selector list holds `selector`. */
  const rule = (selector: string): string =>
    [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)]
      .filter(([, list]) =>
        list
          .split(',')
          .map(part => part.trim())
          .includes(selector)
      )
      .map(([, , decls]) => decls)
      .join('\n');

  it('reads its size from a hook', () => {
    expect(rule('.wr-pagination')).toMatch(/--wr-pagination-ellipsis-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-pagination__ellipsis')).toMatch(/font-size: var\(--wr-pagination-ellipsis-font-size\);/);
  });
});
