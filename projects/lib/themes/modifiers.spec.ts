import { readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { beforeAll, describe, expect, it } from 'vitest';

import { LIB } from '../spec-sass';

import { declarations, selectors, sheet, themeSheet } from './spec-theme';

/**
 * A theme's rest rule outranks the component's own modifiers: a hook set on
 * `.wr-table` takes the padding of `.wr-table--sm` with it, and the small table
 * is as tall as the default one. Nothing else shows it: the build passes and
 * the default size looks right. So each hook a modifier sets, and a theme sets
 * at rest, is set by the theme for that modifier too.
 */
const MODIFIERS = ['sm', 'lg', 'square', 'rounded', 'pill', 'flat', 'offline', 'readonly', 'disabled'];

/** A theme has corners of its own at every size and shape, except a square. */
const isCorner = (modifier: string, hook: string): boolean => modifier !== 'square' && hook.endsWith('-radius');

/** What a theme keeps the same under a modifier on purpose, whatever the theme. */
const KEPT = new Set([
  'tag--rounded --wr-tag-padding-x',
  'segmented--sm --wr-segmented-padding',
  'segmented--lg --wr-segmented-padding',
  'kbd--lg --wr-kbd-depth',
  'select-panel--sm --wr-option-gap',
  'select-panel--lg --wr-option-gap',
]);

const KEPT_BY: Readonly<Record<string, readonly string[]>> = {
  ramsive: ['slider--disabled --wr-slider-thumb-border'],
  // Every alert is a plate of ink already, and a read-only field stands on paper.
  brockinger: [
    'alert--offline --wr-alert-bg',
    'alert--offline --wr-alert-title',
    'alert--offline --wr-alert-message',
    'alert--offline --wr-alert-close',
    'avatar--square --wr-avatar-radius',
    'comment-composer--readonly --wr-comment-composer-bg',
  ],
  rodkovsky: ['slider--disabled --wr-slider-thumb-border'],
  // Every select is a pill.
  danneburn: ['select--rounded --wr-select-padding-x'],
  tanakoike: [],
  beckston: [],
  ratzlaff: [],
  kare: [],
  tufte: [],
  yamaeda: [],
  imhof: [],
  howlivan: [],
};

function entries(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'themes' || !statSync(path).isDirectory()) return [];
    const own = readdirSync(path).includes('styles') && readdirSync(join(path, 'styles')).includes('_index.scss');
    return [...(own ? [relative(LIB, path)] : []), ...entries(path)];
  });
}

/** `[block, modifier, hook]` of every hook a component's own modifier sets. */
let modified: (readonly [string, string, string])[] = [];

beforeAll(() => {
  const found = new Map<string, readonly [string, string, string]>();
  for (const entry of entries(LIB)) {
    for (const rule of sheet(entry)) {
      for (const selector of selectors(rule.selector)) {
        const match = /^\.wr-([a-z]+(?:-[a-z]+)*)--([a-z]+)$/.exec(selector);
        if (match === null || !MODIFIERS.includes(match[2])) continue;
        for (const hook of declarations(rule.body).keys()) {
          if (hook.startsWith('--wr-')) found.set(`${selector} ${hook}`, [match[1], match[2], hook]);
        }
      }
    }
  }
  modified = [...found.values()];
}, 120_000);

describe.each(Object.keys(KEPT_BY))('%s keeps the modifiers of a component', name => {
  it('restates each hook it sets at rest', () => {
    const theme = themeSheet(name);
    const set = theme.themed.flatMap(rule =>
      [...declarations(rule.body).keys()].flatMap(hook =>
        selectors(rule.selector).map(s => [s.replace(theme.scope, '').trim(), hook] as const)
      )
    );
    const missing = modified
      .filter(([block, modifier, hook]) => {
        const own = `.wr-${block}--${modifier}`;
        // `:not(.wr-select--rounded)` leaves the modifier to the component.
        const rest = (s: string): boolean =>
          !s.includes(own) && (s === `.wr-${block}` || new RegExp(`^\\.wr-${block}:not\\(.*\\)$`).test(s));
        const restated = (s: string): boolean => s.replace(/:not\([^()]*\)/g, '').includes(own);
        return (
          !isCorner(modifier, hook) &&
          set.some(([s, h]) => h === hook && rest(s)) &&
          !set.some(([s, h]) => h === hook && restated(s))
        );
      })
      .map(([block, modifier, hook]) => `${block}--${modifier} ${hook}`)
      .filter(key => !KEPT.has(key));

    expect(missing.sort()).toEqual([...KEPT_BY[name]].sort());
  });
});

it('finds the modifiers it judges', () => {
  // A walk that quietly matched nothing would report every theme as clean.
  expect(modified.length).toBeGreaterThan(150);
});
