import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the speed dial action letter size', () => {
  const css = compileSass(`@use 'speed-dial/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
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
    expect(rule('.wr-speed-dial')).toMatch(/--wr-speed-dial-action-font-size: var\(--wr-text-sm\);/);
    expect(rule('.wr-speed-dial__action')).toMatch(/font-size: var\(--wr-speed-dial-action-font-size\);/);
    expect(rule('.wr-speed-dial__action')).toMatch(/font-family: inherit;/);
  });
});
