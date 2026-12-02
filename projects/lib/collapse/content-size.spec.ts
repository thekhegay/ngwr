import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the collapse content size', () => {
  const css = compileSass(`@use 'collapse/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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

  it('sets the body through its own hook', () => {
    expect(rule('.wr-collapse')).toMatch(/--wr-collapse-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-collapse')).toMatch(/font-size: var\(--wr-collapse-font-size\);/);
  });

  it('sets the header to the same size', () => {
    expect(rule('.wr-collapse')).toMatch(/--wr-collapse-header-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-collapse__header')).toMatch(/font-size: var\(--wr-collapse-header-font-size\);/);
  });

  it('leaves the line height to the content', () => {
    expect(rule('.wr-collapse')).not.toMatch(/line-height/);
    expect(rule('.wr-collapse__inner')).not.toMatch(/line-height/);
  });
});
