import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('the window body corners', () => {
  const css = compileSass(`@use 'window/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

  it('rounds the bottom pair when the status bar is empty', () => {
    const body = [...css.matchAll(/(?:^|\n)\s*([^{}]*)\{([^}]*)\}/g)]
      .filter(([, list]) => list.trim() === '.wr-window__body:has(+ .wr-window__status-bar:empty)')
      .map(([, , decls]) => decls)
      .join('\n');
    expect(body).toMatch(/border-radius: var\(--wr-corners, 0 0 var\(--wr-window-radius\) var\(--wr-window-radius\)\)/);
  });
});
