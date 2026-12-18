import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('drawer safe area stylesheet', () => {
  const css = compileSass(`@use 'drawer/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const rule = (side: string): string =>
    new RegExp(`\\.wr-drawer__panel--safe-area\\.wr-drawer__panel--${side}\\s*\\{([^}]*)\\}`).exec(css)?.[1] ?? '';

  it.each(['left', 'right'])('keeps a %s drawer clear of the home indicator', side => {
    expect(rule(side)).toContain('padding-bottom: env(safe-area-inset-bottom)');
  });
});
