import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `kare` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

/**
 * entry, the block that declares the hook, the hook, its default, then the
 * element, the property and the value that read it.
 */
const HOOKS: [
  entry: string,
  block: string,
  hook: string,
  value: string,
  reader: string,
  property: string,
  read: string,
][] = [
  [
    'charts/bar-chart',
    '.wr-bar-chart',
    '--wr-bar-chart-bar-image-size',
    'auto',
    '.wr-bar-chart__bar::after, .wr-bar-chart__series-bar::after',
    'background-size',
    'var(--wr-bar-chart-bar-image-size)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-dot-image-size',
    'auto',
    '.wr-chart-legend__swatch--dot::after',
    'background-size',
    'var(--wr-chart-legend-dot-image-size)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-border-style',
    'solid',
    '.wr-table__th, .wr-table__td',
    'border-bottom',
    'var(--wr-table-row-border-width) var(--wr-table-row-border-style) var(--wr-table-border)',
  ],
  ['tabs', '.wr-tabs', '--wr-tabs-tab-margin', '0px', '.wr-tabs__tab', 'margin', 'var(--wr-tabs-tab-margin)'],
];

/** WCAG relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const channel = (at: number): number => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe('kare hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, _hook, _value, reader, property, read) => {
    expect(declared(entry, reader).get(property)).toBe(read);
  });
});

describe('kare theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('kare');

  const PAGE = 'var(--wr-kare-page)';
  const INK = 'var(--wr-kare-ink)';
  const DOTS = 'var(--wr-kare-dots)';
  const LIFT = 'var(--wr-kare-lift)';
  const ROLES = ['success', 'warning', 'danger', 'info'];

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value);
    expect(pair, name).not.toBeNull();
    return [pair?.[1] ?? '', pair?.[2] ?? ''];
  };

  /** The rule that turns an element into its negative. */
  const negative = themed.find(
    rule => !rule.media && rule.selector !== SCOPE && declarations(rule.body).has('--wr-kare-page')
  );

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/kare']).toEqual({ sass: './themes/kare/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-kare', '1']]);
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
    expect(root.get('--wr-kare-page')).toBe('light-dark(#ffffff, #111111)');
    expect(root.get('--wr-kare-ink')).toBe('light-dark(#000000, #f5f5f5)');
    expect(root.get('--wr-kare-sunk')).toBe('light-dark(#ebebeb, #2a2a2a)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    // The first is registered with the tokens: an `@property` is no rule. The
    // rest the components write on the element.
    const known = new Set<string>(['--wr-corners', '--wr-avatar-size', '--wr-knob-stroke', '--wr-knob-value-color']);
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const property of declarations(rule.body).keys()) known.add(property);
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-kare-')) known.add(property);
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

  it('ships no font, and has two weights', () => {
    expect(root.get('--wr-font-family-base')).toBe("geneva, verdana, 'Segoe UI', sans-serif");
    expect(root.get('--wr-font-weight-medium')).toBe('700');
    expect(root.get('--wr-font-weight-semibold')).toBe('700');
    expect(root.get('--wr-font-weight-bold')).toBe('700');
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/kare';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'kare', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Susan Kare');
    expect(source.match(/susan/gi)).toHaveLength(1);
  });

  it('has no grey tone: the dots are a pattern of the page and the ink', () => {
    expect(root.get('--wr-kare-dots')).toBe(
      `conic-gradient(${PAGE} 25%, ${INK} 0 50%, ${PAGE} 0 75%, ${INK} 0) 0 0 / 4px 4px`
    );
    expect(root.get('--wr-color-surface')).toBe(PAGE);
    expect(root.get('--wr-color-canvas')).toBe(PAGE);
    expect(root.get('--wr-color-hover')).toBe('var(--wr-kare-sunk)');
    expect(root.get('--wr-color-primary')).toBe(INK);
    expect(root.get('--wr-color-primary-contrast')).toBe(PAGE);
    // A veil is a sparser pattern, never a tone over the page.
    expect(root.get('--wr-color-overlay')).toBe('transparent');
    expect(root.get('--wr-kare-veil')).toBe(`conic-gradient(${INK} 25%, transparent 0) 0 0 / 4px 4px`);
  });

  it('keeps every line and every step on a whole pixel, with no blur', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toMatch(/(^|[^\d.])\d*\.\d+px|blur\(/);
      }
    }
    expect(root.get('--wr-kare-lift')).toBe(`2px 2px 0 ${INK}`);
    for (const step of ['sm', 'base', 'lg', 'pill']) expect(root.get(`--wr-border-radius-${step}`), step).toBe('0px');
    expect(themeOf('.wr-tooltip').get('--wr-tooltip-radius')).toBe('7px');
    expect(themeOf('.wr-tabs').get('--wr-tabs-tab-radius')).toBe('7px 7px 0 0');
  });

  it('puts a gradient only where a background reads it', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!/gradient\(|--wr-kare-(dots|veil|plate)\)/.test(value)) continue;
        if (property.startsWith('--wr-kare-')) continue;
        expect(property, rule.selector).toMatch(/-(bg|dot|fill|bar|connector|accent|image)$/);
      }
    }
    // An image takes no position and no size: its size has a hook of its own.
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!property.endsWith('-image') || property.startsWith('--wr-kare-')) continue;
        expect(value, `${rule.selector} ${property}`).not.toMatch(/ \/ |--wr-kare-(dots|veil)\)/);
      }
    }
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent') ?? INK).not.toMatch(/gradient|dots/);
  });

  it('turns what is chosen into its negative, with every token changed over', () => {
    const body = declarations(negative?.body ?? '');
    expect(body.get('--wr-kare-page')).toBe('light-dark(#000000, #f5f5f5)');
    expect(body.get('--wr-kare-ink')).toBe('light-dark(#ffffff, #111111)');
    // Every token the root sets from a private value is set again on a negative.
    for (const name of root.keys()) {
      if (!/^--wr-(color-|border-(subtle|base|strong)|kare-(dots|lift|muted|sunk|hair|focus))/.test(name)) continue;
      if (name === '--wr-color-overlay') continue;
      expect(body.has(name), name).toBe(true);
    }
    expect(body.get('--wr-focus-ring-color')).toBe('var(--wr-kare-focus)');
    const turned = selectors(negative?.selector ?? '').map(part => part.slice(SCOPE.length + 1));
    for (const part of [
      '.wr-table__tr--selected',
      '.wr-option--selected',
      '.wr-sidebar__row--active',
      '.wr-command-palette__option--active',
      '.wr-toast',
    ]) {
      expect(turned, part).toContain(part);
    }
  });

  it('keeps every pair of text and ground readable, light and dark, and turned over', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-kare-ink', '--wr-kare-page'],
      ['--wr-kare-ink', '--wr-kare-sunk'],
      ['--wr-kare-muted', '--wr-kare-page'],
      ['--wr-kare-muted', '--wr-kare-sunk'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-kare-page'],
        [`--wr-color-${role}-ink`, '--wr-kare-sunk'],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
    // On a negative the plate is the ink of the scheme, and a role takes the
    // ink the other scheme gives it.
    const body = declarations(negative?.body ?? '');
    const [plateLight, plateDark] = ['#000000', '#f5f5f5'];
    for (const name of ['--wr-kare-muted', '--wr-kare-focus', ...ROLES.map(role => `--wr-color-${role}-ink`)]) {
      const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(body.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', plateLight), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair?.[2] ?? '', plateDark), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every role a colour of its own, and the primary one the ink', () => {
    const fills = new Set<string>();
    for (const role of ['primary', ...ROLES]) {
      for (const part of ['', '-contrast', '-dark', '-darker', '-light', '-lighter', '-ink', '-soft']) {
        expect(root.has(`--wr-color-${role}${part}`), `${role}${part}`).toBe(true);
      }
    }
    for (const role of ROLES) {
      const [light, dark] = colours(`--wr-color-${role}`);
      fills.add(light).add(`dark ${dark}`);
      expect(root.get(`--wr-color-${role}-soft`)).toBe(PAGE);
    }
    expect(fills.size).toBe(8);
    expect(root.get('--wr-color-primary-soft')).toBe('var(--wr-kare-sunk)');
  });

  it('keeps the focus ring and the first chart colour at 3 to 1 on the page', () => {
    for (const name of ['--wr-kare-focus', '--wr-chart-1']) {
      const [light, dark] = colours(name);
      expect(contrast(light, '#ffffff'), name).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, '#111111'), name).toBeGreaterThanOrEqual(3);
    }
    expect(root.get('--wr-focus-ring-width')).toBe('2px');
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
    expect(root.has('--wr-chart-8')).toBe(false);
  });

  it('lifts a button under the pointer on a hard shadow, and turns a pressed one over', () => {
    expect(themeOf('.wr-btn:not(.wr-btn--pill)').get('--wr-btn-radius')).toBe('7px');
    const lifted = themed.filter(rule => /\.wr-btn\b.*:hover/.test(rule.selector) && rule.body.includes(LIFT));
    expect(lifted.length).toBeGreaterThan(0);
    // The shadow falls to the right in both directions of writing.
    expect(root.get('--wr-kare-lift')).not.toMatch(/-2px/);
  });

  it('frames every bar in ink, and gives each later series a pattern of its own', () => {
    const chart = themeOf('.wr-bar-chart');
    expect(chart.get('--wr-bar-chart-bar-image')).toMatch(
      /^linear-gradient\(var\(--wr-kare-ink\) 1px, transparent 0\)/
    );
    expect(chart.get('--wr-bar-chart-bar-image-size')).toBe('100% 100%, 100% 100%, 100% 100%');
    expect(chart.get('--wr-bar-chart-separator')).toBe(INK);
    const patterns = new Set<string>();
    for (let index = 1; index <= 5; index++) {
      const bar = themeOf(`.wr-bar-chart__series-bar[data-wr-series="${index}"]`);
      const key = themeOf(`.wr-chart-legend__item[data-wr-series="${index}"]`);
      expect(bar.get('--wr-bar-chart-bar-image-size'), `${index}`).toMatch(/, 4px 4px$/);
      const pattern = (bar.get('--wr-bar-chart-bar-image') ?? '').split('transparent 0), ').at(-1) ?? '';
      expect(key.get('--wr-chart-legend-dot-image'), `${index}`).toContain(pattern);
      patterns.add(pattern);
    }
    expect(patterns.size).toBe(5);
  });

  it('draws the lines of a table in dots, and the track of what is ahead in the pattern', () => {
    expect(themeOf('.wr-table').get('--wr-table-row-border-style')).toBe('dotted');
    expect(themeOf('.wr-progress').get('--wr-progress-bar')).toBe(DOTS);
  });

  it('darkens the hair and the muted text under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-kare-hair')).toBe('light-dark(#7c7c7c, #797979)');
    expect(set.get('--wr-kare-muted')).toBe('light-dark(#4a4a4a, #b8b8b8)');
    expect(contrast('#7c7c7c', '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast('#797979', '#111111')).toBeGreaterThanOrEqual(3);

    // The words of a role on its own tint, which is the page.
    for (const role of ROLES) {
      const name = `--wr-color-${role}-ink`;
      const inks = (set.get(name) ?? root.get(name) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, name).toHaveLength(2);
      const grounds = ['#ffffff', '#111111'];
      inks.forEach((ink, scheme) => expect(contrast(ink, grounds[scheme]), `${name} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
