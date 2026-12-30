import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `tufte` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

/** entry, the hook, its default, then the property that reads it. */
const HOOKS: [entry: string, hook: string, value: string, property: string][] = [
  ['alert', '--wr-alert-title-font-style', 'normal', 'font-style'],
  ['badge', '--wr-tag-font-style', 'normal', 'font-style'],
  ['button', '--wr-btn-font-style', 'normal', 'font-style'],
  ['calendar', '--wr-calendar-label-font-style', 'normal', 'font-style'],
  ['calendar', '--wr-calendar-weekday-font-style', 'normal', 'font-style'],
  ['calendar', '--wr-calendar-today-font-style', 'normal', 'font-style'],
  ['charts/line-chart', '--wr-line-chart-grid-dash', 'none', 'stroke-dasharray'],
  ['dialog', '--wr-dialog-title-font-style', 'normal', 'font-style'],
  ['drawer', '--wr-drawer-title-font-style', 'normal', 'font-style'],
  ['dropdown', '--wr-dropdown-item-font-style', 'normal', 'font-style'],
  ['form', '--wr-form-item-label-font-style', 'normal', 'font-style'],
  ['form', '--wr-form-field-label-font-style', 'normal', 'font-style'],
  ['knob', '--wr-knob-track-width', 'calc(var(--wr-knob-stroke, 8) * 1px)', 'stroke-width'],
  ['knob', '--wr-knob-value-width', 'calc(var(--wr-knob-stroke, 8) * 1px)', 'stroke-width'],
  ['popover', '--wr-tooltip-font-style', 'normal', 'font-style'],
  ['segmented', '--wr-segmented-selected-font-style', 'normal', 'font-style'],
  ['sidebar', '--wr-sidebar-row-active-font-style', 'normal', 'font-style'],
  ['sidebar', '--wr-sidebar-row-hover-text-decoration', 'none', 'text-decoration'],
  ['sidebar', '--wr-sidebar-row-hover-underline-offset', 'auto', 'text-underline-offset'],
  ['stepper', '--wr-stepper-label-font-style', 'normal', 'font-style'],
  ['table', '--wr-table-head-font-style', 'normal', 'font-style'],
  ['table', '--wr-table-frame-inline-width', 'var(--wr-table-frame-width)', 'border-inline-width'],
  ['tabs', '--wr-tabs-font-style', 'normal', 'font-style'],
  ['tabs', '--wr-tabs-active-font-style', 'var(--wr-tabs-font-style)', 'font-style'],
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

/** What a reader marks as strong is the one bold thing. */
const STRONG = '--wr-editor-content-strong-font-weight';

describe('tufte hooks', { timeout: COMPILE_TIMEOUT }, () => {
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

describe('tufte theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('tufte');

  const PAGE = 'var(--wr-tufte-page)';
  const INK = 'var(--wr-tufte-ink)';
  const SUNK = 'var(--wr-tufte-sunk)';
  const RED = 'var(--wr-color-danger)';
  const ROLES = ['success', 'warning', 'danger', 'info'];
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
    expect(manifest.exports['./themes/tufte']).toEqual({ sass: './themes/tufte/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-tufte', '1']]);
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
    expect(root.get('--wr-tufte-page')).toBe('light-dark(#fffff8, #17160f)');
    expect(root.get('--wr-tufte-ink')).toBe('light-dark(#161512, #ece8da)');
    expect(root.get('--wr-tufte-sunk')).toBe('light-dark(#f3f0e2, #25231a)');
    expect(root.get('--wr-tufte-line')).toBe('light-dark(#a8a392, #5f5a4b)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    // The first is registered with the tokens: an `@property` is no rule. The
    // rest the components write on the element.
    const known = new Set<string>([
      '--wr-corners',
      '--wr-avatar-size',
      '--wr-knob-stroke',
      '--wr-knob-value-color',
      '--wr-bar-chart-start',
      '--wr-bar-chart-size',
      '--wr-bar-chart-zero',
      '--wr-bar-chart-step',
      '--wr-event-calendar-color',
    ]);
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const property of declarations(rule.body).keys()) known.add(property);
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-tufte-')) known.add(property);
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

  it('ships no font, and has one weight', () => {
    expect(root.get('--wr-font-family-base')).toBe("'Iowan Old Style', 'Palatino Linotype', palatino, georgia, serif");
    for (const step of ['medium', 'semibold', 'bold', 'extrabold']) {
      expect(root.get(`--wr-font-weight-${step}`), step).toBe('400');
    }
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (property.endsWith('-font-weight'))
          expect(value, `${rule.selector} ${property}`).toBe(property === STRONG ? '700' : '400');
      }
    }
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/tufte';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'tufte', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Edward Tufte');
    expect(source.match(/edward/gi)).toHaveLength(1);
  });

  it('has square corners, no shadow of depth and no bare zero', () => {
    for (const step of ['sm', 'base', 'lg']) expect(root.get(`--wr-border-radius-${step}`), step).toBe('0px');
    for (const step of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${step}`), step).toBe('none');
    }
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
      }
    }
  });

  it('puts a gradient only where a background reads it', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!value.includes('gradient(') || property.startsWith('--wr-tufte-')) continue;
        expect(property, rule.selector).toMatch(/-(bg|mask|fill|bar|connector|image)$/);
      }
    }
    expect(given('--wr-calendar-accent').join(' ')).not.toContain('gradient');
  });

  it('makes the ink the main colour and keeps red for what needs a look', () => {
    expect(root.get('--wr-color-primary')).toBe(INK);
    expect(root.get('--wr-color-primary-contrast')).toBe(PAGE);
    expect(root.get('--wr-color-surface')).toBe(PAGE);
    expect(root.get('--wr-color-hover')).toBe(SUNK);
    expect(themeOf('.wr-tabs').get('--wr-tabs-indicator')).toBe(RED);
    expect(themeOf('.wr-sidebar__row').get('--wr-sidebar-row-active-indicator')).toBe(RED);
  });

  it('turns a toast into the plate of ink, with every token changed over', () => {
    const plate = themeOf('.wr-toast');
    expect(plate.get('--wr-tufte-page')).toBe('light-dark(#161512, #ece8da)');
    expect(plate.get('--wr-tufte-ink')).toBe('light-dark(#fffff8, #17160f)');
    for (const name of root.keys()) {
      if (!/^--wr-(color-|border-(subtle|base|strong)|tufte-(muted|sunk|hair|line|focus|lift))/.test(name)) continue;
      if (name === '--wr-color-overlay') continue;
      expect(plate.has(name), name).toBe(true);
    }
    for (const name of ['--wr-tufte-muted', '--wr-tufte-focus', ...ROLES.map(role => `--wr-color-${role}-ink`)]) {
      const pair = PAIR.exec(plate.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', '#161512'), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair?.[2] ?? '', '#ece8da'), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-tufte-ink', '--wr-tufte-page'],
      ['--wr-tufte-ink', '--wr-tufte-sunk'],
      ['--wr-tufte-muted', '--wr-tufte-page'],
      ['--wr-tufte-muted', '--wr-tufte-sunk'],
      ['--wr-tufte-page', '--wr-tufte-lift'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-tufte-page'],
        [`--wr-color-${role}-ink`, '--wr-tufte-sunk'],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every role a colour of its own and no tint', () => {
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
  });

  it('keeps the focus ring, the red rule and the first chart colour at 3 to 1 on the page', () => {
    for (const name of ['--wr-tufte-focus', '--wr-chart-1', '--wr-color-danger']) {
      const [light, dark] = colours(name);
      expect(contrast(light, '#fffff8'), name).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, '#17160f'), name).toBeGreaterThanOrEqual(3);
    }
    expect(root.get('--wr-focus-ring-width')).toBe('2px');
    expect(root.get('--wr-focus-ring-offset')).toBe('3px');
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
    expect(root.get('--wr-chart-7')).toBe('light-dark(#9982d4, #625fa5)');
    expect(root.has('--wr-chart-8')).toBe(false);
  });

  it('draws a field as one line under its text, and keeps the frame of a textarea', () => {
    expect(root.get('--wr-tufte-rule')).toBe('inset 0 calc(-1 * 1px) 0 var(--wr-tufte-line)');
    expect(root.get('--wr-tufte-rule-hover')).toBe(`inset 0 calc(-1 * 1px) 0 ${INK}`);
    for (const [selector, block] of [
      ['.wr-input', 'input'],
      ['.wr-input-group', 'input-group'],
      ['.wr-select', 'select'],
      ['.wr-cascader', 'cascader'],
    ]) {
      const field = themeOf(selector);
      expect(field.get(`--wr-${block}-border`), selector).toBe('transparent');
      expect(field.get(`--wr-${block}-shadow`), selector).toBe('var(--wr-tufte-rule)');
    }
    expect(given('--wr-textarea-border')[0]).toBe('var(--wr-tufte-hair)');
  });

  it('keeps a button in a field 24px wide, though the text stands 2px in', () => {
    expect(themeOf('.wr-input-group').get('--wr-input-group-toggle-padding-x')).toBe('0.375rem');
    expect(themeOf('button.wr-input-group__affix').get('--wr-input-group-padding-x')).toBe('0.375rem');
  });

  it('sets what is chosen, and what heads a part, in italic', () => {
    for (const hook of HOOKS.filter(([, name]) => name.endsWith('-font-style')).map(([, name]) => name)) {
      if (hook === '--wr-tabs-font-style') continue;
      expect(given(hook), hook).toContain('italic');
    }
    // A tab at rest is upright: the italic is the mark of the open one.
    expect(given('--wr-tabs-font-style')).toEqual([]);
  });

  it('floats a calendar on a sheet of the page, and keeps a pinned cell opaque', () => {
    const popup = themeOf('.wr-date-picker-overlay .wr-calendar');
    expect(popup.get('--wr-calendar-bg')).toBe(PAGE);
    expect(popup.get('--wr-calendar-border')).toBe(INK);
    expect(popup.get('--wr-calendar-border-width')).toBe('1px');
    expect(themeOf('.wr-table').get('--wr-table-bg')).toBe(PAGE);
  });

  it('cuts the grid into each bar at every step of the scale', () => {
    const masks = given('--wr-bar-chart-bar-mask');
    expect(masks.length).toBeGreaterThanOrEqual(6);
    for (const mask of masks) {
      expect(mask).toMatch(/^repeating-linear-gradient\((0|90|180|270)deg, #000 /);
      expect(mask).toContain('var(--wr-bar-chart-step, 1)');
      expect(mask).toContain('1.5px');
    }
    expect(themeOf('.wr-line-chart').get('--wr-line-chart-grid-dash')).toBe('1 4');
  });

  it('darkens the lines and the muted text under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-tufte-hair')).toBe('light-dark(#878379, #747064)');
    expect(set.get('--wr-tufte-muted')).toBe('light-dark(#524d43, #b4af9c)');
    expect(set.get('--wr-tufte-line')).toBe('light-dark(#6f6b60, #959081)');
    expect(contrast('#878379', '#fffff8')).toBeGreaterThanOrEqual(3);
    expect(contrast('#747064', '#17160f')).toBeGreaterThanOrEqual(3);
    expect(contrast('#524d43', '#f3f0e2')).toBeGreaterThanOrEqual(7);
    expect(contrast('#b4af9c', '#25231a')).toBeGreaterThanOrEqual(7);

    // The words of a role on the page and on what is sunk.
    for (const role of ROLES) {
      const inks = (set.get(`--wr-color-${role}-ink`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, role).toHaveLength(2);
      const grounds = ['#f3f0e2', '#25231a'];
      inks.forEach((ink, scheme) => expect(contrast(ink, grounds[scheme]), `${role} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
