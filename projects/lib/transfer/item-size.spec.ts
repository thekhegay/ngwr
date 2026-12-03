import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the transfer item size', () => {
  const css = compileSass(`@use 'transfer/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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

  it('reads the row text from its own hooks at md', () => {
    expect(rule('.wr-transfer__item')).toMatch(/--wr-transfer-item-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-transfer__item')).toMatch(/--wr-transfer-item-line-height: var\(--wr-control-line-height-md\);/);
  });

  it('hands them to the checkbox that draws the label', () => {
    expect(rule('.wr-transfer__item .wr-checkbox')).toMatch(
      /--wr-checkbox-font-size: var\(--wr-transfer-item-font-size\);/
    );
    expect(rule('.wr-transfer__item .wr-checkbox')).toMatch(
      /--wr-checkbox-line-height: var\(--wr-transfer-item-line-height\);/
    );
  });

  it('follows the control sizes at sm and lg', () => {
    expect(rule('.wr-transfer--sm .wr-transfer__item')).toMatch(/--wr-transfer-item-font-size: var\(--wr-text-xs\);/);
    expect(rule('.wr-transfer--sm .wr-transfer__item')).toMatch(
      /--wr-transfer-item-line-height: var\(--wr-control-line-height-sm\);/
    );
    expect(rule('.wr-transfer--lg .wr-transfer__item')).toMatch(/--wr-transfer-item-font-size: var\(--wr-text-base\);/);
    expect(rule('.wr-transfer--lg .wr-transfer__item')).toMatch(
      /--wr-transfer-item-line-height: var\(--wr-control-line-height-lg\);/
    );
  });
});
