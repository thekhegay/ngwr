import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

const css = compileSass(`@use 'input/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

describe('the input stylesheet', () => {
  it('ends a single-line field that overflows in an ellipsis, and leaves a textarea alone', () => {
    const field = /\.wr-input:where\(:not\(textarea\)\)\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(field).toMatch(/text-overflow: ellipsis/);
  });
});
