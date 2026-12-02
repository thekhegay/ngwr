import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the card content size', () => {
  const css = compileSass(`@use 'card/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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

  it('sets the body and the footer through its own hook', () => {
    expect(rule('.wr-card')).toMatch(/--wr-card-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-card')).toMatch(/font-size: var\(--wr-card-font-size\);/);
    expect(rule('.wr-card__body')).not.toMatch(/font-size/);
    expect(rule('.wr-card__footer')).not.toMatch(/font-size/);
  });

  it('keeps the header one step bigger', () => {
    expect(rule('.wr-card')).toMatch(/--wr-card-header-font-size: var\(--wr-text-base\);/);
    expect(rule('.wr-card__header')).toMatch(/font-size: var\(--wr-card-header-font-size\);/);
  });

  it('leaves the line height to the content', () => {
    expect(rule('.wr-card')).not.toMatch(/line-height/);
    expect(rule('.wr-card__header')).not.toMatch(/line-height/);
  });
});
