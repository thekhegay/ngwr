import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `ratzlaff` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

const LAYERED = 'linear-gradient(var(--wr-table-head-bg), var(--wr-table-head-bg))';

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
  ['alert', '.wr-alert', '--wr-alert-shadow', 'none', '.wr-alert', 'box-shadow', 'var(--wr-alert-shadow)'],
  [
    'avatar',
    '.wr-avatar',
    '--wr-avatar-image',
    'initial',
    '.wr-avatar-group > .wr-avatar',
    'background-image',
    'var(--wr-avatar-image, linear-gradient(var(--wr-avatar-bg), var(--wr-avatar-bg)))',
  ],
  ['badge', '.wr-badge', '--wr-badge-image', 'none', '.wr-badge', 'background-image', 'var(--wr-badge-image)'],
  ['badge', '.wr-badge', '--wr-badge-shadow', 'none', '.wr-badge', 'box-shadow', 'var(--wr-badge-shadow)'],
  [
    'charts/bar-chart',
    '.wr-bar-chart',
    '--wr-bar-chart-bar-image',
    'none',
    '.wr-bar-chart__bar::after, .wr-bar-chart__series-bar::after',
    'background-image',
    'var(--wr-bar-chart-bar-image)',
  ],
  [
    'charts/donut-chart',
    '.wr-donut-chart',
    '--wr-donut-chart-filter',
    'none',
    '.wr-donut-chart svg',
    'filter',
    'var(--wr-donut-chart-filter)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-overflow',
    'visible',
    '.wr-segmented',
    'overflow',
    'var(--wr-segmented-overflow)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-completed-bg',
    'initial',
    '.wr-stepper__header--completed .wr-stepper__indicator',
    'background',
    'var(--wr-stepper-indicator-completed-bg, var(--wr-stepper-accent))',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-head-image',
    'initial',
    '.wr-table__th--pin-left, .wr-table__th--pin-right',
    'background-image',
    `var(--wr-table-head-image, ${LAYERED})`,
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-even',
    'transparent',
    ':where(.wr-table__tr:nth-child(even of .wr-table__tr))',
    'background',
    'var(--wr-table-row-even)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-selected-color',
    'inherit',
    '.wr-table__tr--selected, .wr-table__tr--selected:hover',
    'color',
    'var(--wr-table-row-selected-color)',
  ],
  ['tabs', '.wr-tabs', '--wr-tabs-tab-shadow', 'none', '.wr-tabs__tab', 'box-shadow', 'var(--wr-tabs-tab-shadow)'],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-strip-radius',
    '0px',
    '.wr-tabs__strip',
    'border-radius',
    'var(--wr-tabs-strip-radius)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-strip-shadow',
    'initial',
    '.wr-tabs__strip',
    'box-shadow',
    'var(--wr-tabs-strip-shadow, inset 0 calc(-1 * var(--wr-tabs-border-width)) 0 var(--wr-tabs-border))',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-strip-inline-size',
    'auto',
    '.wr-tabs__strip',
    'inline-size',
    'var(--wr-tabs-strip-inline-size)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-strip-margin',
    '0px',
    '.wr-tabs__strip',
    'margin-inline',
    'var(--wr-tabs-strip-margin)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-frame',
    'inline',
    '.wr-alert__icon-frame',
    'display',
    'var(--wr-alert-icon-frame)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-sign-transform',
    'none',
    '.wr-alert__icon-sign',
    'transform',
    'var(--wr-alert-icon-sign-transform)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-dot-image',
    'none',
    '.wr-chart-legend__swatch--dot::after',
    'background-image',
    'var(--wr-chart-legend-dot-image)',
  ],
  ...['select', 'cascader', 'tree'].map(
    name =>
      [
        name,
        `.wr-${name}`,
        `--wr-${name}-chevron-margin`,
        '0px',
        `.wr-${name}__chevron`,
        'margin-inline-end',
        `var(--wr-${name}-chevron-margin)`,
      ] as (typeof HOOKS)[number]
  ),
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

/** `colour` with `share` of `other` in it, as `color-mix(in srgb)` gives. */
function mix(colour: string, other: string, share: number): string {
  const channel = (at: number): string =>
    Math.round(parseInt(colour.slice(at, at + 2), 16) * (1 - share) + parseInt(other.slice(at, at + 2), 16) * share)
      .toString(16)
      .padStart(2, '0');
  return `#${channel(1)}${channel(3)}${channel(5)}`;
}

describe('ratzlaff hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it('lists every hook the theme was given', () => {
    expect(HOOKS).toHaveLength(22);
    expect(new Set(HOOKS.map(([, , hook]) => hook)).size).toBe(22);
  });

  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, _hook, _value, reader, property, read) => {
    expect(declared(entry, reader).get(property)).toBe(read);
  });

  it('leaves a face, a title cell and a column of tabs as they were drawn', () => {
    expect(declared('avatar', '.wr-avatar').get('background-image')).toBe('var(--wr-avatar-image, none)');
    expect(declared('table', '.wr-table__th').get('background-image')).toBe('var(--wr-table-head-image, none)');
    expect(declared('tabs', '.wr-tabs--vertical > .wr-tabs__strip').get('box-shadow')).toBe(
      'var(--wr-tabs-strip-shadow, inset calc(-1 * var(--wr-tabs-border-width)) 0 0 var(--wr-tabs-border))'
    );
    expect(declared('tabs', '[dir=rtl] .wr-tabs--vertical > .wr-tabs__strip').get('box-shadow')).toBe(
      'var(--wr-tabs-strip-shadow, inset var(--wr-tabs-border-width) 0 0 var(--wr-tabs-border))'
    );
  });

  it('stripes a table under every tint of a row, and behind a pinned cell', () => {
    // `:where()` weighs nothing: a selected, a hovered and a toned row lie over it.
    const even = ':where(.wr-table__tr:nth-child(even of .wr-table__tr))';
    expect(declared('table', `${even} > :where(.wr-table__td--pin-left, .wr-table__td--pin-right)`)).toEqual(
      new Map([['background-image', 'linear-gradient(var(--wr-table-row-even), var(--wr-table-row-even))']])
    );
  });
});

describe('ratzlaff theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('ratzlaff');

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
  const GEL = 'var(--wr-ratzlaff-gel)';
  const EDGE = 'var(--wr-ratzlaff-edge)';

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/ratzlaff']).toEqual({ sass: './themes/ratzlaff/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-ratzlaff', '1']]);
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
    expect(root.get('--wr-ratzlaff-page')).toBe('light-dark(#f2f3f5, #22252a)');
    expect(root.get('--wr-ratzlaff-ink')).toBe('light-dark(#14171b, #eef0f2)');
    expect(root.get('--wr-ratzlaff-well')).toBe('light-dark(#ffffff, #191b1f)');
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
        if (property.startsWith('--wr-ratzlaff-')) known.add(property);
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
    expect(root.get('--wr-font-family-base')).toBe("'Lucida Grande', 'Lucida Sans Unicode', 'Segoe UI', sans-serif");
    expect(root.get('--wr-font-weight-medium')).toBe('400');
    expect(root.get('--wr-font-weight-bold')).toBe('600');
    expect(root.get('--wr-font-weight-extrabold')).toBe('400');
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/ratzlaff';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'ratzlaff', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Cordell Ratzlaff');
    expect(source.match(/cordell/gi)).toHaveLength(1);
  });

  it('reads the gloss in every light of the gel, and nowhere as a fixed number', () => {
    expect(root.get('--wr-ratzlaff-gloss')).toBe('1');
    const gloss = themed.filter(rule => declarations(rule.body).has('--wr-ratzlaff-gloss'));
    expect(gloss.map(rule => rule.selector)).toEqual([SCOPE]);
    const gel = themed.find(rule => declarations(rule.body).has('--wr-ratzlaff-gel'));
    expect(declarations(gel?.body ?? '').get('--wr-ratzlaff-gel')).toBe('var(--wr-ratzlaff-gel-image) border-box');
    const value = declarations(gel?.body ?? '').get('--wr-ratzlaff-gel-image') ?? '';
    // The glow from below and the four steps of the body.
    expect(value.match(/calc\(var\(--wr-ratzlaff-gloss\) \* /g)).toHaveLength(5);
    expect(value).toContain('radial-gradient(ellipse 78% 58% at 50% 106%');
    for (const white of ['76%', '46%', '8%', '42%', '82%']) {
      expect(value, white).toContain(`calc(var(--wr-ratzlaff-gloss) * ${white})`);
    }
  });

  it('declares the gel on each element that sets its tint, its lift or its dim', () => {
    const wearers = themed.find(rule => declarations(rule.body).has('--wr-ratzlaff-gel'))?.selector ?? '';
    const blocks = new Set(
      themed
        .filter(rule => rule.selector !== SCOPE && /--wr-ratzlaff-(tint|lift|dim):/.test(rule.body))
        .flatMap(rule => selectors(rule.selector))
        // The element the rule ends on: its last class with no modifier.
        .map(selector => /.*(\.wr-[a-z-]+?(?:__[a-z-]+)?)(?![a-z-]|__)/.exec(selector.replace(/--[a-z-]+/g, ''))?.[1])
    );
    expect(blocks.size).toBeGreaterThan(5);
    const gelled = themed
      .filter(rule => declarations(rule.body).has('--wr-ratzlaff-gel'))
      .map(rule => rule.selector.replace(/--[a-z-]+/g, ''));
    for (const block of blocks) {
      expect(
        gelled.some(selector => new RegExp(`\\${block}(?![a-z_-])`).test(selector)),
        `${block} in ${wearers}`
      ).toBe(true);
    }
  });

  it('puts a gradient only where a background reads it', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (
          !/gradient\(|--wr-ratzlaff-(gel|gel-image|plastic|bead|bead-image|groove|chrome|stripes|menu|row)\)/.test(
            value
          )
        )
          continue;
        if (property.startsWith('--wr-ratzlaff-')) continue;
        expect(property, rule.selector).toMatch(
          /-(bg|bg-hover|bg-checked|image|track|thumb|fill|bar|connector|accent)$|^--wr-btn-pressed-bg$/
        );
      }
    }
    // An image takes no box, no position and no size.
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!property.endsWith('-image') || property.startsWith('--wr-ratzlaff-gel')) continue;
        expect(value, `${rule.selector} ${property}`).not.toMatch(
          /border-box|no-repeat|\)\s+[\w% ]*\/ |--wr-ratzlaff-(gel|bead|plastic)\)/
        );
      }
    }
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent')).toBe('var(--wr-color-primary)');
    expect(themeOf('.wr-table').get('--wr-table-head-bg')).not.toMatch(/gradient/);
    expect(themeOf('.wr-table').get('--wr-table-row-selected')).toBe('var(--wr-ratzlaff-row-flat)');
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
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-page'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-card'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-sunk'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-well'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-side'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-row-even'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-row-hover'],
      ['--wr-ratzlaff-ink', '--wr-ratzlaff-chrome-flat'],
      ['--wr-ratzlaff-muted', '--wr-ratzlaff-page'],
      ['--wr-ratzlaff-muted', '--wr-ratzlaff-card'],
      ['--wr-ratzlaff-muted', '--wr-ratzlaff-sunk'],
      ['--wr-ratzlaff-muted', '--wr-ratzlaff-well'],
      ['--wr-ratzlaff-on-night', '--wr-ratzlaff-night'],
      ['--wr-ratzlaff-focus-on-night', '--wr-ratzlaff-night'],
      ['--wr-ratzlaff-on-row', '--wr-ratzlaff-row-flat'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-ratzlaff-page'],
        [`--wr-color-${role}-ink`, '--wr-ratzlaff-card'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-darker`],
        [`--wr-ratzlaff-${role}-on-night`, '--wr-ratzlaff-night'],
        ['--wr-ratzlaff-ink', `--wr-color-${role}-soft`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps a label readable on the darkest step of its gel, pressed too', () => {
    for (const role of ROLES) {
      const [onLight, onDark] = colours(`--wr-color-${role}-contrast`);
      const [light, dark] = colours(`--wr-color-${role}`);
      for (const [on, fill] of [
        [onLight, light],
        [onDark, dark],
      ]) {
        // The step with the least light in it, then under a press.
        const darkest = mix(fill, '#ffffff', 0.08);
        expect(contrast(on, darkest), `${role} ${fill}`).toBeGreaterThanOrEqual(4.5);
        expect(contrast(on, mix(darkest, '#000000', 0.1)), `${role} ${fill}, pressed`).toBeGreaterThanOrEqual(4.5);
        // With the gloss off the gel is the flat colour.
        expect(contrast(on, mix(fill, '#000000', 0.1)), `${role} ${fill}, flat`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps white readable on both ends of the row under the pointer', () => {
    const row = root.get('--wr-ratzlaff-row') ?? '';
    expect(row).toBe('linear-gradient(#3874c4, light-dark(#2965bb, #285ea9))');
    for (const stop of row.match(/#[0-9a-f]{6}/g) ?? []) {
      expect(contrast('#ffffff', stop), stop).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the ink of a role readable on every step of the plate of an outlined button', () => {
    for (const plate of ['--wr-ratzlaff-plate', '--wr-ratzlaff-plate-hover']) {
      const stops = [...(root.get(plate) ?? '').matchAll(/light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)/g)];
      expect(stops, plate).toHaveLength(4);
      for (const role of ROLES) {
        const [inkLight, inkDark] = colours(`--wr-color-${role}-ink`);
        for (const [, light, dark] of stops) {
          expect(contrast(inkLight, light), `${role} on ${light}`).toBeGreaterThanOrEqual(4.5);
          expect(contrast(inkDark, dark), `${role} on ${dark}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('stands the chevron of a field that opens on a plate of gel, at the end of the field', () => {
    for (const [selector, hook] of [
      ['.wr-select', '--wr-select-bg'],
      ['.wr-cascader', '--wr-cascader-bg'],
      ['.wr-tree--combobox', '--wr-tree-trigger-bg'],
    ]) {
      expect(themeOf(selector).get(hook), selector).toMatch(/^radial-gradient\([^;]+ right 3px center/);
      expect(themeOf(`${selector}:dir(rtl)`).get(hook), selector).toMatch(/^radial-gradient\([^;]+ left 3px center/);
    }
    // Free text opens nothing.
    expect(themeOf('.wr-select.wr-select--tag').get('--wr-select-bg')).toBe('var(--wr-ratzlaff-well)');
  });

  it('keeps the focus ring, the first chart colour and the rim of gel at 3 to 1 on the page', () => {
    const [pageLight, pageDark] = colours('--wr-ratzlaff-page');
    for (const mark of ['--wr-ratzlaff-focus', '--wr-chart-1']) {
      const [light, dark] = colours(mark);
      expect(contrast(light, pageLight), `${mark}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, pageDark), `${mark}, dark`).toBeGreaterThanOrEqual(3);
    }
    const [edgeLight, edgeDark] = colours('--wr-ratzlaff-plastic-edge');
    expect(contrast(edgeLight, pageLight)).toBeGreaterThanOrEqual(3);
    // In the dark the plastic itself stands off the page.
    expect(contrast(edgeDark, '#5f6670')).toBeGreaterThanOrEqual(3);
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
  });

  it('makes an action a capsule of plastic, and one with a role a capsule of gel', () => {
    const button = themeOf('.wr-btn');
    expect(button.get('--wr-btn-radius')).toBe('var(--wr-border-radius-pill)');
    expect(button.get('--wr-btn-corner-shape')).toBe('round');
    const filled = themed.filter(rule => declarations(rule.body).get('--wr-btn-bg') === GEL);
    for (const role of ROLES) {
      expect(
        filled.some(rule => rule.selector.includes(`.wr-btn--${role}`)),
        role
      ).toBe(true);
    }
    for (const rule of filled) expect(declarations(rule.body).get('--wr-btn-border'), rule.selector).toBe(EDGE);
  });

  it('lights a field at work with a glow, and keeps an outline where colours are forced', () => {
    expect(root.get('--wr-ratzlaff-glow')).toBe(
      '0 0 0 3px var(--wr-ratzlaff-focus), 0 0 9px 2px var(--wr-ratzlaff-focus)'
    );
    expect(themeOf('.wr-input:focus').get('--wr-input-shadow')).toBe('var(--wr-ratzlaff-glow)');
    expect(themeOf('.wr-select').get('--wr-select-focus-shadow')).toBe('var(--wr-ratzlaff-glow)');
    // The ring of a control is an outline, which forced colours keep.
    expect(root.get('--wr-focus-ring-width')).toBe('3px');
    for (const rule of themed) {
      expect(declarations(rule.body).get('--wr-focus-ring-width') ?? '3px', rule.selector).toBe('3px');
    }
  });

  it('joins the tabs and the options in one capsule, the chosen one of gel', () => {
    const tabs = themeOf('.wr-tabs');
    expect(tabs.get('--wr-tabs-strip-radius')).toBe('var(--wr-border-radius-pill)');
    expect(tabs.get('--wr-tabs-strip-inline-size')).toBe('fit-content');
    expect(tabs.get('--wr-tabs-active-bg')).toBe(GEL);
    expect(tabs.get('--wr-tabs-indicator-width')).toBe('0px');
    const strip = themed.filter(rule => rule.selector.includes('.wr-tabs'));
    // No background has a logical position: the line between tabs is restated for RTL.
    expect(strip.some(rule => rule.selector.includes(':dir(rtl)') && rule.body.includes('--wr-tabs-tab-bg'))).toBe(
      true
    );
    // The open tab covers the rim of the capsule, so it carries its own.
    expect(themeOf('.wr-tabs__tab--active').get('--wr-tabs-tab-shadow')).toBe(
      'inset 0 0 0 1px var(--wr-ratzlaff-edge)'
    );
    const segmented = themeOf('.wr-segmented');
    expect(segmented.get('--wr-segmented-overflow')).toBe('hidden');
    expect(segmented.get('--wr-segmented-selected-bg')).toBe(GEL);
    // The capsule cuts an outset ring, so it stands inside.
    expect(segmented.get('--wr-focus-ring-offset')).toBe('-3px');
  });

  it('stripes a table, and turns the chosen row white on blue', () => {
    const table = themeOf('.wr-table');
    expect(table.get('--wr-table-row-even')).toBe('var(--wr-ratzlaff-row-even)');
    expect(table.get('--wr-table-row-selected-color')).toBe('var(--wr-ratzlaff-on-row)');
    expect(table.get('--wr-table-head-image')).toContain('var(--wr-ratzlaff-chrome)');
    expect(table.get('--wr-table-head-image')).toMatch(/^linear-gradient\(90deg, /);
    expect(themeOf('.wr-table:dir(rtl)').get('--wr-table-head-image')).toMatch(/^linear-gradient\(270deg, /);
  });

  it('lights a bar from one side, and a lying one from above', () => {
    const upright = themeOf('.wr-bar-chart').get('--wr-bar-chart-bar-image') ?? '';
    const lying = themeOf('.wr-bar-chart.wr-bar-chart--horizontal').get('--wr-bar-chart-bar-image') ?? '';
    expect(upright).toMatch(/^linear-gradient\(\s*90deg, /);
    expect(lying).toMatch(/^linear-gradient\(\s*color-mix/);
    expect(upright).toContain('var(--wr-ratzlaff-gloss)');
    expect(themeOf('.wr-donut-chart').get('--wr-donut-chart-filter')).toMatch(/^drop-shadow\(/);
  });

  it('darkens the hair and the muted text under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-ratzlaff-hair')).toBe('light-dark(#7f8287, #878c92)');
    expect(set.get('--wr-ratzlaff-muted')).toBe('light-dark(#444a52, #cacfd5)');
    expect(contrast('#7f8287', '#f2f3f5')).toBeGreaterThanOrEqual(3);
    expect(contrast('#878c92', '#22252a')).toBeGreaterThanOrEqual(3);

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
