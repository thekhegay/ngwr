import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the image cropper empty text size', () => {
  const css = compileSass(`@use 'image-cropper/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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
    expect(rule('.wr-image-cropper__empty')).toMatch(/--wr-image-cropper-empty-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-image-cropper__empty')).toMatch(/font-size: var\(--wr-image-cropper-empty-font-size\);/);
  });
});
