/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { LIB } from '../spec-sass';

import { declarations, type Rule, sheet, themeSheet } from './spec-theme';

/**
 * A theme may fill a fill hook with a gradient. A `background-color` that reads
 * it is then invalid, and a `background-image` of `none` laid over the
 * shorthand wipes it: either way the box is see-through.
 */
function entries(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'themes' || !statSync(path).isDirectory()) return [];
    const own = existsSync(join(path, 'styles/_index.scss'));
    return [...(own ? [relative(LIB, path)] : []), ...entries(path)];
  });
}

const reads = (value: string): string[] => [...value.matchAll(/var\(\s*(--wr-[\w-]+)/g)].map(match => match[1]);

describe('themed backgrounds', () => {
  const themes = readdirSync(join(LIB, 'themes')).filter(name => existsSync(join(LIB, 'themes', name, '_index.scss')));
  const rulesOf: Rule[] = [];
  const images = new Set<string>();
  const none = new Set<string>();

  beforeAll(() => {
    const set: [string, string][] = [];
    for (const name of themes) {
      for (const rule of themeSheet(name).themed) set.push(...declarations(rule.body));
    }
    let size = -1;
    while (size !== images.size) {
      size = images.size;
      for (const [hook, value] of set) {
        if (!hook.startsWith('--')) continue;
        if (/gradient\(|url\(/.test(value) || reads(value).some(read => images.has(read))) images.add(hook);
      }
    }
    for (const entry of entries(LIB)) {
      for (const rule of sheet(entry)) {
        rulesOf.push(rule);
        for (const [hook, value] of declarations(rule.body)) if (value === 'none') none.add(hook);
      }
    }
  }, 120_000);

  it('lays no image that is none by default over a background a theme fills with one', () => {
    expect(images).toContain('--wr-slider-thumb');
    const wiped = rulesOf
      .filter(rule => {
        const own = declarations(rule.body);
        return (
          reads(own.get('background') ?? '').some(hook => images.has(hook)) &&
          reads(own.get('background-image') ?? '').some(hook => none.has(hook))
        );
      })
      .map(rule => rule.selector);

    expect([...new Set(wiped)]).toEqual([]);
  });

  it('reads no hook a theme fills with an image as a background colour', () => {
    expect(images).toContain('--wr-select-panel-bg');
    const invalid = rulesOf
      .filter(rule => reads(declarations(rule.body).get('background-color') ?? '').some(hook => images.has(hook)))
      .map(rule => rule.selector);

    expect([...new Set(invalid)]).toEqual([]);
  });
});
