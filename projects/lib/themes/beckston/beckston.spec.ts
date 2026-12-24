import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `beckston` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 * A shape that did not exist before is a pseudo-element whose `content` is a
 * hook, `none` until a theme sets it.
 */

const SEPARATOR = '.wr-breadcrumbs__item:not(:first-child)::before';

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
    'avatar',
    '.wr-avatar',
    '--wr-avatar-ring-width',
    '1px',
    '.wr-avatar-group > .wr-avatar',
    'box-shadow',
    'inset 0 0 0 var(--wr-avatar-ring-width) var(--wr-avatar-ring), 0 0 0 var(--wr-avatar-group-ring-width) var(--wr-avatar-group-ring-color)',
  ],
  ['badge', '.wr-tag', '--wr-tag-mark', 'none', '.wr-tag::before', 'content', 'var(--wr-tag-mark)'],
  ['badge', '.wr-tag', '--wr-tag-mark-size', '0px', '.wr-tag::before', 'block-size', 'var(--wr-tag-mark-size)'],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-mark-width',
    'var(--wr-tag-mark-size)',
    '.wr-tag::before',
    'inline-size',
    'var(--wr-tag-mark-width)',
  ],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-mark-color',
    'currentcolor',
    '.wr-tag::before',
    'background',
    'var(--wr-tag-mark-color)',
  ],
  ['badge', '.wr-tag', '--wr-tag-mark-border', '0', '.wr-tag::before', 'border', 'var(--wr-tag-mark-border)'],
  ['badge', '.wr-tag', '--wr-tag-mark-radius', '50%', '.wr-tag::before', 'border-radius', 'var(--wr-tag-mark-radius)'],
  [
    'breadcrumbs',
    '.wr-breadcrumbs',
    '--wr-breadcrumbs-separator-width',
    'auto',
    SEPARATOR,
    'inline-size',
    'var(--wr-breadcrumbs-separator-width)',
  ],
  [
    'breadcrumbs',
    '.wr-breadcrumbs',
    '--wr-breadcrumbs-separator-height',
    'auto',
    SEPARATOR,
    'block-size',
    'var(--wr-breadcrumbs-separator-height)',
  ],
  [
    'breadcrumbs',
    '.wr-breadcrumbs',
    '--wr-breadcrumbs-separator-bg',
    'transparent',
    SEPARATOR,
    'background',
    'var(--wr-breadcrumbs-separator-bg)',
  ],
  [
    'knob',
    '.wr-knob',
    '--wr-knob-linecap',
    'round',
    ':where(.wr-knob__track, .wr-knob__value)',
    'stroke-linecap',
    'var(--wr-knob-linecap)',
  ],
  [
    'timeline',
    '.wr-timeline-item',
    '--wr-timeline-item-connector-width',
    '1.5px',
    '.wr-timeline--vertical .wr-timeline-item::before',
    'width',
    'var(--wr-timeline-item-connector-width)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-text-decoration',
    'none',
    '.wr-btn',
    'text-decoration',
    'var(--wr-btn-text-decoration)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-text-decoration-thickness',
    'auto',
    '.wr-btn',
    'text-decoration-thickness',
    'var(--wr-btn-text-decoration-thickness)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-text-underline-offset',
    'auto',
    '.wr-btn',
    'text-underline-offset',
    'var(--wr-btn-text-underline-offset)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-selected-bg',
    'initial',
    '.wr-calendar__day--selected',
    'background',
    'var(--wr-calendar-selected-bg, var(--wr-calendar-accent))',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-bg',
    'transparent',
    '.wr-sidebar__row',
    'background',
    'var(--wr-sidebar-row-bg)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-padding-start',
    'initial',
    '.wr-sidebar__row',
    'padding-inline-start',
    'var(--wr-sidebar-row-padding-start, var(--wr-sidebar-row-padding-x))',
  ],
  ['tabs', '.wr-tabs', '--wr-tabs-tab-bg', 'transparent', '.wr-tabs__tab', 'background', 'var(--wr-tabs-tab-bg)'],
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

describe('beckston hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it('lists every hook the theme was given', () => {
    expect(HOOKS).toHaveLength(19);
    expect(new Set(HOOKS.map(([, , hook]) => hook)).size).toBe(19);
  });

  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, _hook, _value, reader, property, read) => {
    expect(declared(entry, reader).get(property)).toBe(read);
  });

  it('draws no new shape until a hook asks for one', () => {
    for (const [, , hook, value, , property] of HOOKS) {
      if (property === 'content') expect(value, hook).toBe('none');
    }
    expect(HOOKS.filter(([, , , , , property]) => property === 'content')).toHaveLength(1);
  });

  it('fills a chosen month, quarter and year as it fills a chosen day', () => {
    expect(declared('calendar', '.wr-calendar__chip--selected').get('background')).toBe(
      'var(--wr-calendar-selected-bg, var(--wr-calendar-accent))'
    );
  });
});

describe('beckston theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('beckston');

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value);
    if (pair) return [pair[1], pair[2]];
    expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
    return [value, value];
  };

  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const INK = 'var(--wr-beckston-ink)';
  const PAGE = 'var(--wr-beckston-page)';
  const LINE = 'var(--wr-beckston-line)';
  const ROUTE = 'var(--wr-chart-1)';

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/beckston']).toEqual({ sass: './themes/beckston/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-beckston', '1']]);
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
    expect(root.get('--wr-beckston-page')).toBe('light-dark(#ffffff, #15171d)');
    expect(root.get('--wr-beckston-ink')).toBe('light-dark(#17191f, #f0f1f3)');
    expect(root.get('--wr-beckston-river')).toBe('light-dark(#d3e8f4, #22394a)');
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
        if (property.startsWith('--wr-beckston-')) known.add(property);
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

  it('ships no font, and maps the weights the face lacks', () => {
    expect(root.get('--wr-font-family-base')).toBe(
      "'Gill Sans', 'Gill Sans Nova', 'Gill Sans MT', 'PT Sans', 'Segoe UI', sans-serif"
    );
    expect(root.get('--wr-font-weight-medium')).toBe('600');
    expect(root.get('--wr-font-weight-bold')).toBe('600');
    expect(root.get('--wr-font-weight-extrabold')).toBe('600');
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/beckston';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'beckston', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Harry Beck and Edward Johnston');
    expect(source.match(/johnston/gi)).toHaveLength(1);
  });

  it('casts no shadow: what floats is framed by the line', () => {
    expect(root.get('--wr-shadow-xs')).toBe('none');
    expect(root.get('--wr-shadow-sm')).toBe('none');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!/shadow|filter/.test(property)) continue;
        // A blur is the third length of a shadow, and none here is above zero.
        expect(value, `${rule.selector} ${property}`).not.toMatch(/-?\d+px -?\d+px [1-9]\d*px/);
      }
    }
  });

  it('keeps every radius one length', () => {
    for (const size of ['sm', 'base', 'lg']) {
      expect(root.get(`--wr-border-radius-${size}`), size).toBe('0.25rem');
    }
  });

  it('gives every role a colour of its own in both schemes', () => {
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

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-beckston-ink', '--wr-beckston-page'],
      ['--wr-beckston-ink', '--wr-beckston-card'],
      ['--wr-beckston-ink', '--wr-beckston-sunk'],
      ['--wr-beckston-ink', '--wr-beckston-river'],
      ['--wr-beckston-muted', '--wr-beckston-page'],
      ['--wr-beckston-muted', '--wr-beckston-card'],
      ['--wr-beckston-muted', '--wr-beckston-sunk'],
      ['--wr-beckston-on-night', '--wr-beckston-night'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-beckston-page'],
        [`--wr-color-${role}-ink`, '--wr-beckston-card'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-darker`],
        [`--wr-beckston-${role}-on-night`, '--wr-beckston-night'],
        ['--wr-beckston-ink', `--wr-color-${role}-soft`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the line, the focus ring and every role but yellow at 3 to 1 on the page', () => {
    const [pageLight, pageDark] = colours('--wr-beckston-page');
    const marks = ['--wr-beckston-line', '--wr-border-strong', '--wr-beckston-focus', '--wr-chart-1'];
    for (const role of ROLES) if (role !== 'warning') marks.push(`--wr-color-${role}`);
    for (const mark of marks) {
      const [light, dark] = colours(mark);
      expect(contrast(light, pageLight), `${mark}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, pageDark), `${mark}, dark`).toBeGreaterThanOrEqual(3);
    }
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
  });

  it('underlines a quiet button, and leaves the current page of a pagination plain', () => {
    const ghost = themed.filter(rule => declarations(rule.body).get('--wr-btn-text-decoration') === 'underline');
    expect(ghost.length).toBeGreaterThan(0);
    for (const rule of ghost) expect(rule.selector).toMatch(/ghost|fill=clear|text|link/);
    const plain = themed.filter(rule => declarations(rule.body).get('--wr-btn-text-decoration') === 'none');
    expect(plain.some(rule => rule.selector.includes('wr-pagination'))).toBe(true);
  });

  it('draws a chosen day as a ring with no fill, and leaves the accent a colour', () => {
    const calendar = themeOf('.wr-calendar');
    expect(calendar.get('--wr-calendar-selected-bg')).toBe('transparent');
    expect(calendar.get('--wr-calendar-selected-shadow')).toBe('inset 0 0 0 5px var(--wr-color-primary)');
    expect(calendar.get('--wr-calendar-accent')).not.toMatch(/gradient/);
    expect(calendar.get('--wr-calendar-today-lamp')).toBe("''");
  });

  it('runs the line under the tabs, with a tick under each and a ring under the open one', () => {
    const tabs = themed.filter(rule => rule.selector.includes('.wr-tabs'));
    const value = (hook: string): string[] =>
      tabs.map(rule => declarations(rule.body).get(hook)).filter((v): v is string => v !== undefined);
    expect(value('--wr-tabs-tab-bg').some(v => v.includes(`linear-gradient(${ROUTE}, ${ROUTE})`))).toBe(true);
    expect(value('--wr-tabs-active-bg').some(v => v.includes('radial-gradient(') && v.includes(INK))).toBe(true);
    // No background has a logical position: each mark is restated for RTL.
    expect(tabs.some(rule => rule.selector.includes(':dir(rtl)') && rule.body.includes('--wr-tabs-tab-bg'))).toBe(true);
  });

  it('runs the line down a menu, with a ring on the current row, on either side', () => {
    const sidebar = themed.filter(rule => rule.selector.includes('.wr-sidebar'));
    const has = (hook: string, part: string, rtl: boolean): boolean =>
      sidebar.some(
        rule => rule.selector.includes(':dir(rtl)') === rtl && (declarations(rule.body).get(hook) ?? '').includes(part)
      );
    for (const rtl of [false, true]) {
      expect(has('--wr-sidebar-list-bg', `linear-gradient(${ROUTE}, ${ROUTE})`, rtl), `line, rtl ${rtl}`).toBe(true);
      expect(has('--wr-sidebar-row-bg', 'linear-gradient(', rtl), `tick, rtl ${rtl}`).toBe(true);
      expect(has('--wr-sidebar-row-active-bg', 'radial-gradient(', rtl), `ring, rtl ${rtl}`).toBe(true);
    }
  });

  it('marks a tag with a piece of the line in the colour of its role', () => {
    const tag = themeOf('.wr-tag');
    expect(tag.get('--wr-tag-mark')).toBe("''");
    expect(tag.get('--wr-tag-mark-size')).toBe('8px');
    expect(tag.get('--wr-tag-mark-width')).toBe('22px');
    expect(tag.get('--wr-tag-mark-radius')).toBe('0px');
    expect(tag.get('--wr-tag-bg')).toBe('transparent');
    // A frame says the kind, so a framed tag has no piece of the line in it.
    const framed = themed.find(
      rule => rule.selector.includes('.wr-tag--outlined') && declarations(rule.body).has('--wr-tag-mark')
    );
    expect(framed && declarations(framed.body).get('--wr-tag-mark')).toBe('none');
  });

  it('puts a ring on the end of a progress bar and of the first line of a chart', () => {
    const lamp = themeOf('.wr-progress:not(.wr-progress--indeterminate)');
    expect(lamp.get('--wr-progress-lamp')).toBe("''");
    expect(lamp.get('--wr-progress-lamp-bg')).toBe(PAGE);
    expect(lamp.get('--wr-progress-lamp-border')).toBe(`5px solid ${INK}`);
    expect(themeOf('.wr-bar-chart').get('--wr-chart-zero-width')).toBe('8px');
  });

  it('frames what floats with the line', () => {
    expect(root.get('--wr-shadow-overlay')).toBe(`0 0 0 1px ${LINE}`);
  });

  it('darkens the hair and the muted text under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-beckston-hair')).toBe('light-dark(#82868e, #757a83)');
    expect(set.get('--wr-beckston-muted')).toBe('light-dark(#4c515c, #b1b8c2)');
    expect(contrast('#82868e', '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast('#757a83', '#15171d')).toBeGreaterThanOrEqual(3);

    // The words of a role on its own tint.
    for (const role of ROLES) {
      const name = `--wr-color-${role}-ink`;
      const inks = (set.get(name) ?? root.get(name) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      const tints = (root.get(`--wr-color-${role}-soft`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, name).toHaveLength(2);
      inks.forEach((ink, scheme) => expect(contrast(ink, tints[scheme]), `${name} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
