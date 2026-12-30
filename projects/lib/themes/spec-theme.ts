import { existsSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { compileSass, LIB } from '../spec-sass';

/**
 * What the theme specs share. They read COMPILED CSS: jsdom applies no
 * stylesheet, so nothing rendered can show a theme or a hook.
 */
const strip = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  readonly selector: string;
  readonly body: string;
  readonly media: boolean;
}

/** Every style rule of `css`, flat, with whether an at-rule holds it. */
function rules(css: string): Rule[] {
  const out: Rule[] = [];
  let depth = 0;
  let start = 0;
  const heads: string[] = [];
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === '{') {
      heads.push(css.slice(start, i).trim());
      depth++;
      start = i + 1;
    } else if (char === '}') {
      const head = heads.pop() ?? '';
      if (!head.startsWith('@') && !css.slice(start, i).includes('{')) {
        out.push({
          selector: head.replace(/\s+/g, ' '),
          body: css.slice(start, i),
          media: heads.some(h => h.startsWith('@')),
        });
      }
      depth--;
      start = i + 1;
    } else if (char === ';' && depth === 0) {
      start = i + 1;
    }
  }
  return out;
}

/** The declarations of one rule body, by property; a later one wins. */
function declarations(body: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of body.split(';')) {
    const at = part.indexOf(':');
    if (at === -1) continue;
    map.set(
      part.slice(0, at).trim(),
      part
        .slice(at + 1)
        .trim()
        .replace(/\s+/g, ' ')
    );
  }
  return map;
}

/** The selectors of a list, split on the commas outside every parenthesis. */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    else if (list[i] === ')') depth--;
    else if (list[i] === ',' && depth === 0) {
      out.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(list.slice(start).trim());
  return out;
}

const sheets = new Map<string, Rule[]>();

function sheet(entry: string): Rule[] {
  let found = sheets.get(entry);
  if (found === undefined) {
    found = rules(strip(compileSass(`@use '${entry}/styles';`)));
    sheets.set(entry, found);
  }
  return found;
}

/** Every entry point under `dir` that ships a stylesheet, the themes aside. */
function entries(dir: string = LIB): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'themes' || !statSync(path).isDirectory()) return [];
    const own = readdirSync(path).includes('styles') && readdirSync(join(path, 'styles')).includes('_index.scss');
    return [...(own ? [relative(LIB, path)] : []), ...entries(path)];
  });
}

/** What the rules with exactly this selector, outside any at-rule, declare. */
function declared(entry: string, selector: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const rule of sheet(entry)) {
    if (rule.media || rule.selector !== selector) continue;
    for (const [property, value] of declarations(rule.body)) map.set(property, value);
  }
  return map;
}

/** A compiled theme: all its rules, the scoped ones, and what it sets where. */
interface ThemeSheet {
  readonly scope: string;
  readonly all: Rule[];
  readonly themed: Rule[];
  /** What the theme sets on the root, outside any at-rule. */
  readonly root: Map<string, string>;
  /** What it sets on `selector`, written without the scope, outside any at-rule. */
  readonly of: (selector: string) => Map<string, string>;
}

function themeSheet(name: string): ThemeSheet {
  const scope = `:root[data-wr-theme=${name}]`;
  const all = rules(strip(compileSass(`@use 'themes/${name}';`)));
  const themed = all.filter(rule => rule.selector.includes('data-wr-theme'));
  const exact = (selector: string): Map<string, string> => {
    const map = new Map<string, string>();
    for (const rule of themed) {
      if (rule.media || (rule.selector !== selector && !selectors(rule.selector).includes(selector))) continue;
      for (const [property, value] of declarations(rule.body)) map.set(property, value);
    }
    return map;
  };
  return { scope, all, themed, root: exact(scope), of: selector => exact(`${scope} ${selector}`) };
}

/** Every theme that ships. */
const THEMES = readdirSync(join(LIB, 'themes')).filter(name => existsSync(join(LIB, 'themes', name, '_index.scss')));

export { declarations, declared, entries, rules, selectors, sheet, strip, THEMES, themeSheet };
export type { Rule, ThemeSheet };
