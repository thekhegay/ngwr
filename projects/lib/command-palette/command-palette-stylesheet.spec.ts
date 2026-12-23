import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

describe('command palette stylesheet', () => {
  it('ends a long search placeholder in an ellipsis', () => {
    const css = compileSass(`@use 'command-palette/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
    const rule = /\.wr-command-palette__search input\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';
    expect(rule).toContain('text-overflow: ellipsis');
  });

  it('hides an empty footer after the rule that lays it out', () => {
    const css = compileSass(`@use 'command-palette/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
    const hidden = css.search(/\.wr-command-palette__footer:not\(:has\(\*\)\)\s*\{\s*display: none/);
    expect(hidden).toBeGreaterThan(css.search(/\.wr-command-palette__footer\s*\{/));
  });
});
