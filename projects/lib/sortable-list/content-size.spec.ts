import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the sortable list content size', () => {
  const css = compileSass(`@use 'sortable-list/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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

  it('sets the rows through its own hook', () => {
    expect(rule('.wr-sortable-list')).toMatch(/--wr-sortable-list-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-sortable-list')).toMatch(/font-size: var\(--wr-sortable-list-font-size\);/);
  });

  it('gives the drag preview the same size outside the list', () => {
    expect(rule('.cdk-drag-preview.wr-sortable-list__item')).toMatch(
      /font-size: var\(--wr-sortable-list-font-size, var\(--wr-text-sm\)\);/
    );
  });
});
