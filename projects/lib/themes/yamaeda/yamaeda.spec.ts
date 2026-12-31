import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `yamaeda` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

/** entry, the hook, its default, then the property that reads it. */
const HOOKS: [entry: string, hook: string, value: string, property: string][] = [
  ['calendar', '--wr-calendar-label-font-family', 'inherit', 'font-family'],
  ['card', '--wr-card-header-font-family', 'inherit', 'font-family'],
  ['charts/donut-chart', '--wr-donut-chart-center-value-font-family', 'inherit', 'font-family'],
  ['drawer', '--wr-drawer-title-font-family', 'inherit', 'font-family'],
  ['empty', '--wr-empty-title-font-family', 'inherit', 'font-family'],
  ['input', '--wr-input-group-toggle-start-radius', 'initial', 'border-start-end-radius'],
  ['input', '--wr-input-group-toggle-end-radius', 'initial', 'border-end-end-radius'],
  ['page-header', '--wr-page-header-title-font-family', 'inherit', 'font-family'],
  ['result', '--wr-result-title-font-family', 'inherit', 'font-family'],
  ['slider', '--wr-slider-thumb-border-width', '2px', 'border'],
  ['slider', '--wr-slider-thumb-image', 'none', 'background'],
  ['switch', '--wr-switch-thumb-image', 'none', 'background'],
  ['typography', '--wr-typeset-headings-font-family', 'inherit', 'font-family'],
];

const LEAF = /^\d+px \d+px \d+px \d+px$/;

/** WCAG relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const channel = (at: number): number => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The layers of a shadow: split at the commas outside any bracket. */
function layers(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < value.length; at++) {
    if (value[at] === '(') depth++;
    if (value[at] === ')') depth--;
    if (value[at] === ',' && depth === 0) {
      out.push(value.slice(from, at).trim());
      from = at + 1;
    }
  }
  return [...out, value.slice(from).trim()];
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** What a reader marks as strong is the one bold thing. */
const STRONG = '--wr-editor-content-strong-font-weight';

describe('yamaeda hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s declares %s as %s', (entry, hook, value) => {
    const declaring = sheet(entry).filter(rule => !rule.media && declarations(rule.body).has(hook));
    expect(declaring.length).toBeGreaterThan(0);
    for (const rule of declaring) expect(declarations(rule.body).get(hook), rule.selector).toBe(value);
  });

  it.each(HOOKS)('%s reads %s', (entry, hook, _value, property) => {
    const readers = sheet(entry).filter(rule => declarations(rule.body).get(property)?.startsWith(`var(${hook}`));
    expect(readers.length).toBeGreaterThan(0);
  });
});

describe('yamaeda theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('yamaeda');

  const PAGE = 'var(--wr-yamaeda-page)';
  const CARD = 'var(--wr-yamaeda-card)';
  const MINT = 'var(--wr-yamaeda-mint)';
  const MAIN = 'var(--wr-color-primary)';
  const SOFT = 'var(--wr-color-primary-soft)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = PAIR.exec(value);
    expect(pair, name).not.toBeNull();
    return [pair?.[1] ?? '', pair?.[2] ?? ''];
  };

  /** Every value the theme gives `hook`, on any element and in any state. */
  const given = (hook: string): string[] =>
    themed.flatMap(rule => {
      const value = declarations(rule.body).get(hook);
      return value === undefined ? [] : [value];
    });

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/yamaeda']).toEqual({ sass: './themes/yamaeda/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-yamaeda', '1']]);
  });

  it('writes custom properties only', () => {
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        expect(property.startsWith('--wr-'), `${rule.selector} sets ${property}`).toBe(true);
      }
    }
  });

  it('writes a scheme-dependent colour once, as light-dark(), with no dark selector', () => {
    for (const rule of themed) expect(rule.selector).not.toMatch(/dark|color-scheme/);
    expect(root.get('--wr-yamaeda-page')).toBe('light-dark(#fdf9f4, #1c1416)');
    expect(root.get('--wr-yamaeda-card')).toBe('light-dark(#fffdfa, #261b1e)');
    expect(root.get('--wr-yamaeda-ink')).toBe('light-dark(#331a20, #f3e7de)');
    expect(root.get('--wr-yamaeda-line')).toBe('light-dark(#bb8f8a, #835f61)');
    expect(root.get('--wr-yamaeda-mint')).toBe('light-dark(#cfe6dd, #22443a)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#a01c38, #f08a9b)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#c04c0c, #f39a5f)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    // The first is registered with the tokens: an `@property` is no rule. The
    // rest the components write on the element.
    const known = new Set<string>(['--wr-corners', '--wr-knob-stroke', '--wr-knob-value-color']);
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const [property, value] of declarations(rule.body)) {
        known.add(property);
        // A hook with no declaration is one the component reads with a fallback.
        for (const [, name] of value.matchAll(/var\((--wr-[\w-]+),/g)) known.add(name);
      }
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-yamaeda-')) known.add(property);
      }
    }
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(known.has(property), `${property} is no hook`).toBe(true);
        for (const [, name] of value.matchAll(/var\((--wr-[\w-]+)/g)) {
          expect(known.has(name), `${rule.selector} reads ${name}`).toBe(true);
        }
      }
    }
  });

  it('ships no font, names two faces and has one weight', () => {
    expect(root.get('--wr-font-family-base')).toBe("seravek, 'Gill Sans Nova', 'Segoe UI', sans-serif");
    expect(root.get('--wr-yamaeda-serif')).toBe("cochin, 'Palatino Linotype', georgia, serif");
    for (const step of ['medium', 'semibold', 'bold', 'extrabold']) {
      expect(root.get(`--wr-font-weight-${step}`), step).toBe('400');
    }
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (/-(font-)?weight$/.test(property))
          expect(value, `${rule.selector} ${property}`).toBe(property === STRONG ? '700' : '400');
        if (property.endsWith('-font-family') && property !== '--wr-font-family-base') {
          expect(value, `${rule.selector} ${property}`).toBe('var(--wr-yamaeda-serif)');
        }
      }
    }
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/yamaeda';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('sets headings, tabs and numbers in the second face', () => {
    for (const hook of [
      ...HOOKS.filter(([, name]) => name.endsWith('-font-family')).map(([, name]) => name),
      '--wr-typography-font-family',
      '--wr-tabs-tab-font-family',
      '--wr-dialog-title-font-family',
      '--wr-alert-title-font-family',
      '--wr-statistic-value-font-family',
      '--wr-bar-chart-value-font-family',
      '--wr-knob-font-family',
    ]) {
      expect(given(hook), hook).toContain('var(--wr-yamaeda-serif)');
    }
    for (let level = 1; level <= 6; level++) {
      const heading = themeOf(`.wr-typography.wr-typography--h${level}`);
      expect(heading.get('--wr-typography-font-weight'), `h${level}`).toBe('400');
    }
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'yamaeda', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Ayao Yamana and Mitsugu Maeda');
    expect(source.match(/yamana/gi)).toHaveLength(1);
    expect(source.match(/mitsugu/gi)).toHaveLength(1);
  });

  it('casts no shadow, blurs nothing and writes no bare zero', () => {
    for (const step of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${step}`), step).toBe('none');
    }
    expect(root.get('--wr-corner-shape')).toBe('round');
    expect(root.get('--wr-corner-scale')).toBe('1');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
        // A shadow is a line: no offset and no blur.
        if (property.includes('shadow') && value !== 'none' && !value.startsWith('var(')) {
          for (const layer of layers(value)) {
            expect(layer, `${rule.selector} ${property}`).toMatch(/^(inset )?0 0 0 \d+px /);
          }
        }
      }
    }
  });

  it('puts a gradient only where a background reads it', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!value.includes('gradient(') || property.startsWith('--wr-yamaeda-')) continue;
        expect(property, rule.selector).toMatch(/-(bg|image|dot)$/);
      }
    }
    expect(given('--wr-calendar-accent').join(' ')).not.toContain('gradient');
  });

  it('cuts every corner as a leaf, and never the same on both sides', () => {
    const leaves = given('--wr-corners');
    expect(leaves.length).toBeGreaterThan(40);
    for (const leaf of leaves) {
      // An ellipse, and the bars of a window, each of which has half a leaf.
      if (leaf.includes('%') || leaf.includes('0px')) continue;
      expect(leaf).toMatch(LEAF);
      const [a, b, c, d] = leaf.split(' ');
      expect([a, b]).toEqual([c, d]);
      expect(a).not.toBe(b);
    }
    expect(themeOf('.wr-btn:not(.wr-btn--pill)').get('--wr-corners')).toBe('17px 4px 17px 4px');
    expect(themeOf('.wr-card').get('--wr-corners')).toBe('44px 6px 44px 6px');
    expect(themeOf('.wr-dialog-panel').get('--wr-corners')).toBe('36px 5px 36px 5px');
    expect(themeOf('.wr-calendar').get('--wr-corners')).toBe('28px 5px 28px 5px');
    expect(themeOf('.wr-window').get('--wr-corners')).toBe('28px 5px 28px 5px');
    expect(themeOf('.wr-window__chrome').get('--wr-corners')).toBe('27px 4px 0px 0px');
    expect(themeOf('.wr-checkbox').get('--wr-checkbox-radius')).toBe('7px 2px 7px 2px');
    // A tag and the track of a switch stay capsules.
    expect(themeOf('.wr-tag').get('--wr-tag-radius')).toBe('var(--wr-border-radius-pill)');
    expect(given('--wr-switch-track-radius')).toEqual([]);
  });

  it('rounds a pile less than a bar, and closes the gaps of a dialog between neighbours', () => {
    expect(themeOf('.wr-bar-chart').get('--wr-chart-bar-radius')).toBe('99px');
    expect(themeOf('.wr-bar-chart.wr-bar-chart--stacked').get('--wr-chart-bar-radius')).toBe('8px');
    expect(themeOf('.wr-dialog__title:has(+ .wr-dialog__content)').get('--wr-dialog-title-padding')).toMatch(/ 0px$/);
    expect(themeOf('.wr-dialog__title + .wr-dialog__content').get('--wr-yamaeda-gap-above')).toBe('0.875rem');
    expect(themeOf('.wr-dialog__content:has(+ .wr-dialog__footer)').get('--wr-yamaeda-gap-below')).toBe('0px');
  });

  it('keeps the leaf of a button group whole in both directions', () => {
    const group = themeOf('.wr-btn-group > .wr-btn');
    expect(group.get('--wr-btn-group-start-start-radius')).toBe('17px');
    expect(group.get('--wr-btn-group-end-start-radius')).toBe('4px');
    expect(group.get('--wr-btn-group-start-end-radius')).toBe('4px');
    expect(group.get('--wr-btn-group-end-end-radius')).toBe('17px');
    const turned = themeOf('.wr-btn-group > .wr-btn:dir(rtl)');
    expect(turned.get('--wr-btn-group-start-start-radius')).toBe('4px');
    expect(turned.get('--wr-btn-group-end-start-radius')).toBe('17px');
    expect(turned.get('--wr-btn-group-start-end-radius')).toBe('17px');
    expect(turned.get('--wr-btn-group-end-end-radius')).toBe('4px');
  });

  it('draws a second line inside danger, over the fill it lies on', () => {
    const shadows = [...given('--wr-btn-shadow'), ...given('--wr-btn-focus-shadow')].filter(value =>
      value.includes('inset')
    );
    expect(shadows).toHaveLength(4);
    for (const shadow of shadows) {
      expect(shadow).toMatch(/^inset 0 0 0 2px var\(--wr-btn-bg\), inset 0 0 0 3px /);
    }
    expect(shadows[0]).toContain('color-mix(in srgb, var(--wr-btn-color) 75%, transparent)');
    // Outlined, the second line is the word itself.
    expect(shadows[1]).toBe('inset 0 0 0 2px var(--wr-btn-bg), inset 0 0 0 3px var(--wr-btn-color)');
    expect(shadows[3]).toBe(shadows[1]);
    // A wrong field is doubled too, at rest.
    const wrong = themed.find(rule => rule.selector.includes('.wr-form-item--error'));
    expect(declarations(wrong?.body ?? '').get('--wr-yamaeda-ring')).toBe('inset 0 0 0 1px var(--wr-color-danger-ink)');
  });

  it('opens the chosen day into a flower of circles, and keeps the accent a colour', () => {
    const chosen = themeOf('.wr-calendar').get('--wr-calendar-selected-bg') ?? '';
    expect(chosen.match(/radial-gradient\(/g)).toHaveLength(7);
    expect(chosen).toContain(MAIN);
    expect(chosen).not.toContain('url(');
    const pointed = themeOf('.wr-calendar .wr-calendar__day').get('--wr-calendar-hover-bg') ?? '';
    expect(pointed.match(/radial-gradient\(/g)).toHaveLength(7);
    expect(pointed).toContain(SOFT);
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent')).toBe(MAIN);
    expect(themeOf('.wr-calendar .wr-calendar__chip').get('--wr-calendar-selected-bg')).toBe(MAIN);
  });

  it('keeps a state under the pointer', () => {
    const row = themeOf('.wr-sidebar__row--active');
    expect(row.get('--wr-sidebar-row-hover-bg')).toBe(MAIN);
    expect(themeOf('.wr-list__item--selected').get('--wr-list-hover-bg')).toBe(SOFT);
    expect(themeOf('.wr-table').get('--wr-table-row-selected')).toBe(SOFT);
    for (const role of ROLES) {
      const hovered = themed.find(
        rule =>
          rule.selector.includes(`.wr-btn--${role}`) &&
          rule.selector.endsWith(':hover') &&
          !/ghost.*\):is|outlined.*\):is/.test(rule.selector)
      );
      expect(hovered, role).toBeDefined();
    }
  });

  it('makes mint a material: the sidebar and the ground under a window', () => {
    expect(themeOf('.wr-sidebar').get('--wr-sidebar-bg')).toBe(MINT);
    expect(root.get('--wr-color-overlay')).toContain(MINT);
    for (const role of ROLES) expect(root.get(`--wr-color-${role}`)).not.toContain('mint');
    // What stands on it: the text, the quiet text, the focus ring and the current row.
    const [mintLight, mintDark] = colours('--wr-yamaeda-mint');
    for (const name of ['--wr-yamaeda-ink', '--wr-yamaeda-muted', '--wr-yamaeda-focus', '--wr-color-primary']) {
      const [light, dark] = colours(name);
      expect(contrast(light, mintLight), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark, mintDark), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('turns a toast and a tooltip into plates of the night, with every token changed over', () => {
    const plateRule = themed.find(rule => rule.selector.includes('.wr-toast') && rule.selector.includes('.wr-tooltip'));
    const plate = declarations(plateRule?.body ?? '');
    expect(plateRule?.selector).toContain('.wr-tooltip:not(.wr-chart-tooltip)');
    expect(plate.get('--wr-yamaeda-page')).toBe('light-dark(#331a20, #f3e7de)');
    expect(plate.get('--wr-yamaeda-ink')).toBe('light-dark(#fdf0ea, #331a20)');
    for (const name of root.keys()) {
      if (!/^--wr-(color-|border-(subtle|base|strong)|yamaeda-(muted|sunk|hair|line|focus|card))/.test(name)) continue;
      if (name === '--wr-color-overlay') continue;
      expect(plate.has(name), name).toBe(true);
    }
    for (const name of ['--wr-yamaeda-muted', '--wr-yamaeda-focus', ...ROLES.map(role => `--wr-color-${role}-ink`)]) {
      const pair = PAIR.exec(plate.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', '#331a20'), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair?.[2] ?? '', '#f3e7de'), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
    expect(themeOf('.wr-toast').get('--wr-toast-bg')).toBe(PAGE);
    expect(themeOf('.wr-chart-tooltip').get('--wr-tooltip-bg')).toBe(CARD);
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-yamaeda-ink', '--wr-yamaeda-page'],
      ['--wr-yamaeda-ink', '--wr-yamaeda-sunk'],
      ['--wr-yamaeda-muted', '--wr-yamaeda-page'],
      ['--wr-yamaeda-muted', '--wr-yamaeda-card'],
      ['--wr-yamaeda-muted', '--wr-yamaeda-sunk'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-yamaeda-page'],
        [`--wr-color-${role}-ink`, '--wr-yamaeda-sunk'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-yamaeda-ink`, `--wr-color-${role}-soft`],
        [`--wr-yamaeda-muted`, `--wr-color-${role}-soft`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-darker`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every role every colour, and each a fill of its own', () => {
    const fills = new Set<string>();
    for (const role of ROLES) {
      for (const part of ['', '-contrast', '-dark', '-darker', '-light', '-lighter', '-ink', '-soft']) {
        expect(root.has(`--wr-color-${role}${part}`), `${role}${part}`).toBe(true);
      }
      const [light, dark] = colours(`--wr-color-${role}`);
      fills.add(light).add(`dark ${dark}`);
    }
    expect(fills.size).toBe(10);
  });

  it('keeps the focus ring, the line of a field and the first chart colour at 3 to 1', () => {
    for (const name of ['--wr-yamaeda-focus', '--wr-chart-1', '--wr-color-primary']) {
      const [light, dark] = colours(name);
      expect(contrast(light, '#fdf9f4'), name).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, '#1c1416'), name).toBeGreaterThanOrEqual(3);
    }
    expect(root.get('--wr-focus-ring-width')).toBe('2px');
    expect(root.get('--wr-focus-ring-offset')).toBe('3px');
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
    expect(root.get('--wr-chart-1')).toBe('light-dark(#a01c38, #e84963)');
    expect(root.get('--wr-chart-7')).toBe('light-dark(#935199, #8d4b93)');
    expect(root.has('--wr-chart-8')).toBe(false);
  });

  it('keeps a table opaque, on the page and on paper', () => {
    expect(themeOf('.wr-table').get('--wr-table-bg')).toBe(PAGE);
    const onPaper = themed.find(rule => rule.selector.includes('.wr-card') && rule.selector.endsWith('.wr-table'));
    expect(declarations(onPaper?.body ?? '').get('--wr-table-bg')).toBe(CARD);
  });

  it('darkens the lines, the muted text and the words of a role under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-yamaeda-hair')).toBe('light-dark(#96807d, #887676)');
    expect(set.get('--wr-yamaeda-muted')).toBe('light-dark(#62454b, #cbb4ae)');
    expect(set.get('--wr-yamaeda-line')).toBe('light-dark(#815d5d, #ab8e8c)');
    expect(contrast('#96807d', '#fdf9f4')).toBeGreaterThanOrEqual(3);
    expect(contrast('#887676', '#1c1416')).toBeGreaterThanOrEqual(3);
    expect(contrast('#62454b', '#f6ebe2')).toBeGreaterThanOrEqual(7);
    expect(contrast('#cbb4ae', '#35272b')).toBeGreaterThanOrEqual(7);

    // The words of a role on their own tint.
    for (const role of ROLES) {
      const inks = (set.get(`--wr-color-${role}-ink`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, role).toHaveLength(2);
      const grounds = colours(`--wr-color-${role}-soft`);
      inks.forEach((ink, scheme) => expect(contrast(ink, grounds[scheme]), `${role} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
