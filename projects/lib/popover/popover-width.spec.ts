import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the popover panel width', () => {
  const css = compileSass(`@use 'popover/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const panel = [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)]
    .filter(([, list]) => list!.trim() === '.wr-popover-overlay > *')
    .map(([, , decls]) => decls)
    .join('\n');

  it('reads its bounds from hooks', () => {
    expect(panel).toMatch(/--wr-popover-min-width: 8rem/);
    expect(panel).toMatch(/--wr-popover-max-width: 22rem/);
    expect(panel).toMatch(/min-width: var\(--wr-popover-min-width\)/);
    expect(panel).toMatch(/max-width: var\(--wr-popover-max-width\)/);
  });
});
