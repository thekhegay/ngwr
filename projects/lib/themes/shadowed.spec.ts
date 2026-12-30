/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { beforeAll, describe, expect, it } from 'vitest';

import { declarations, entries, selectors, sheet, themeSheet } from './spec-theme';

/**
 * A custom property an element declares for itself never inherits, so a theme
 * that sets such a hook on a parent sets nothing: the build passes and the
 * default look stays. A theme sets each hook on the element that declares it.
 */
const THEMES = [
  'beckston',
  'brockinger',
  'danneburn',
  'howlivan',
  'imhof',
  'kare',
  'oxendrup',
  'ramsive',
  'ratzlaff',
  'rodkovsky',
  'tanakoike',
  'tufte',
  'yamaeda',
];

/** What BEM names do not say: an element that sits inside another, or is the same one. */
const INSIDE: readonly (readonly [prefix: string, ancestor: string])[] = [
  ['wr-option', 'wr-select-panel'],
  ['wr-cascader__', 'wr-cascader-panel'],
  ['wr-dialog__', 'wr-dialog-panel'],
  ['wr-donut-chart__legend', 'wr-chart-legend'],
  ['wr-chart-legend', 'wr-donut-chart__legend'],
  ['wr-chart-tooltip', 'wr-tooltip'],
];

/** `wr-icon`'s own hook: each component sets it for the slot it draws an icon in. */
const SHARED = ['--wr-icon-size'];

/** Whether `ancestor` is `element` itself or one that holds it. */
const holds = (ancestor: string, element: string): boolean =>
  element === ancestor ||
  element.startsWith(`${ancestor}__`) ||
  element.startsWith(`${ancestor}-`) ||
  INSIDE.some(([prefix, outer]) => element.startsWith(prefix) && outer === ancestor);

/** `selector hook` pairs a theme may set elsewhere, each with its reason. */
const ALLOWED = new Set<string>([]);

/** The compounds of a selector, split at the combinators outside every parenthesis. */
function compounds(selector: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of selector) {
    if (char === '(' || char === '[') depth++;
    else if (char === ')' || char === ']') depth--;
    if (depth === 0 && ' >+~'.includes(char)) {
      if (current) out.push(current);
      current = '';
    } else current += char;
  }
  if (current) out.push(current);
  return out;
}

/** The elements a compound names, a modifier counting as its element. */
const elements = (compound: string): string[] =>
  [...compound.replace(/:(not|has)\((?:[^()]|\([^()]*\))*\)/g, '').matchAll(/\.(wr-[a-z0-9_-]+)/g)].map(
    match => match[1].split('--')[0]
  );

/** hook to the component rules that declare it, by element. */
const declaring = new Map<string, Map<string, string>>();

/** `element hook` pairs where a component reads the hook with no declaration of its own. */
const reading = new Set<string>();

beforeAll(() => {
  // The global tokens are inherited by design; a component that sets one does so for itself.
  const tokens = new Set([...SHARED, ...sheet('theme').flatMap(rule => [...declarations(rule.body).keys()])]);
  for (const entry of entries()) {
    for (const rule of sheet(entry)) {
      const hooks = [...declarations(rule.body).keys()].filter(hook => hook.startsWith('--wr-') && !tokens.has(hook));
      for (const selector of selectors(rule.selector)) {
        for (const element of elements(compounds(selector).at(-1) ?? '')) {
          for (const [, hook] of rule.body.matchAll(/var\((--wr-[a-z0-9-]+)/g)) reading.add(`${element} ${hook}`);
          for (const hook of hooks) {
            const found = declaring.get(hook) ?? new Map<string, string>();
            if (!found.has(element)) found.set(element, selector);
            declaring.set(hook, found);
          }
        }
      }
    }
  }
}, 120_000);

describe.each(THEMES)('%s sets each hook where it is declared', name => {
  it('leaves none above the element that redeclares it', () => {
    const theme = themeSheet(name);
    const set = theme.themed.flatMap(rule =>
      selectors(rule.selector).flatMap(selector => {
        const chain = compounds(selector.replace(theme.scope, '').trim());
        return [...declarations(rule.body).keys()]
          .filter(hook => declaring.has(hook))
          .map(hook => ({ hook, chain, selector: chain.join(' ') || ':root' }));
      })
    );
    const shadowed = set
      .filter(({ hook, chain }) => {
        const found = [...declaring.get(hook)!.keys()];
        const subject = elements(chain.at(-1) ?? '');
        // Declared above the theme's element, the theme's value wins below it.
        const above =
          chain.some(compound => elements(compound).some(element => found.includes(element))) ||
          (subject.length > 0 && subject.every(element => found.some(outer => holds(outer, element))));
        const own = subject.some(element => found.includes(element) || reading.has(`${element} ${hook}`));
        return !own && !above;
      })
      .filter(({ hook, selector }) => !ALLOWED.has(`${selector} ${hook}`))
      .map(
        ({ hook, selector }) =>
          `${name}: ${hook} is set on \`${selector}\`, declared on \`${[...declaring.get(hook)!.values()].join('`, `')}\``
      );

    expect([...new Set(shadowed)].sort()).toEqual([]);
  });
});

it('finds the declarations it judges', () => {
  // A walk that matched nothing would report every theme as clean.
  expect(declaring.size).toBeGreaterThan(300);
});
