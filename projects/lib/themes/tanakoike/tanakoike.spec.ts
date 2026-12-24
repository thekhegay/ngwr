import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `tanakoike` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute,
 * and each state it restyles is restated. A shape that did not exist before is
 * a pseudo-element whose `content` is a hook, `none` until a theme sets it.
 */

/** A button that is off: a loading one keeps its colours. */
const OFF = ':is(:is([disabled], :disabled, .wr-btn--aria-disabled):not(.wr-btn--loading))';

const GROUPED = '.wr-btn-group > .wr-btn';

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
    '--wr-avatar-shadow',
    'inset 0 0 0 var(--wr-avatar-ring-width) var(--wr-avatar-ring)',
    '.wr-avatar',
    'box-shadow',
    'var(--wr-avatar-shadow)',
  ],
  [
    'button',
    GROUPED,
    '--wr-btn-group-start-start-radius',
    'var(--wr-btn-radius)',
    `${GROUPED}:first-child`,
    'border-start-start-radius',
    'var(--wr-btn-group-start-start-radius)',
  ],
  [
    'button',
    GROUPED,
    '--wr-btn-group-end-start-radius',
    'var(--wr-btn-radius)',
    `${GROUPED}:first-child`,
    'border-end-start-radius',
    'var(--wr-btn-group-end-start-radius)',
  ],
  [
    'button',
    GROUPED,
    '--wr-btn-group-start-end-radius',
    'var(--wr-btn-radius)',
    `${GROUPED}:last-child`,
    'border-start-end-radius',
    'var(--wr-btn-group-start-end-radius)',
  ],
  [
    'button',
    GROUPED,
    '--wr-btn-group-end-end-radius',
    'var(--wr-btn-radius)',
    `${GROUPED}:last-child`,
    'border-end-end-radius',
    'var(--wr-btn-group-end-end-radius)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp-width',
    'var(--wr-calendar-today-lamp-size)',
    '.wr-calendar__day--today::after',
    'inline-size',
    'var(--wr-calendar-today-lamp-width)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp-radius',
    '50%',
    '.wr-calendar__day--today::after',
    'border-radius',
    'var(--wr-calendar-today-lamp-radius)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-disabled-mark',
    'none',
    '.wr-calendar__day:disabled:not(.wr-calendar__day--today)::after',
    'content',
    'var(--wr-calendar-disabled-mark)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-disabled-mark-inset',
    '0px',
    '.wr-calendar__day:disabled:not(.wr-calendar__day--today)::after',
    'inset',
    'var(--wr-calendar-disabled-mark-inset)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-disabled-mark-bg',
    'none',
    '.wr-calendar__day:disabled:not(.wr-calendar__day--today)::after',
    'background',
    'var(--wr-calendar-disabled-mark-bg)',
  ],
  [
    'checkbox',
    '.wr-checkbox',
    '--wr-checkbox-mark-size',
    '100%',
    '.wr-checkbox__mark',
    'width',
    'var(--wr-checkbox-mark-size)',
  ],
  [
    'checkbox',
    '.wr-checkbox',
    '--wr-checkbox-mark-shift',
    '0px',
    '.wr-checkbox__mark',
    'translate',
    'var(--wr-checkbox-mark-shift)',
  ],
  [
    'checkbox',
    '.wr-checkbox',
    '--wr-checkbox-mark-stroke',
    '2',
    '.wr-checkbox__mark > *',
    'stroke-width',
    'var(--wr-checkbox-mark-stroke)',
  ],
  ['radio', '.wr-radio', '--wr-radio-radius', '50%', '.wr-radio__dot', 'border-radius', 'var(--wr-radio-radius)'],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-nested-active-bg',
    'transparent',
    '.wr-sidebar__list .wr-sidebar__row--active',
    'background',
    'var(--wr-sidebar-row-nested-active-bg)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-radius',
    '50%',
    '.wr-stepper__indicator',
    'border-radius',
    'var(--wr-stepper-indicator-radius)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-shadow',
    'none',
    '.wr-stepper__indicator',
    'box-shadow',
    'var(--wr-stepper-indicator-shadow)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-feet-inset',
    'initial',
    '.wr-tabs__tab--active::after',
    'inset',
    'auto var(--wr-tabs-cap-feet-inset, calc(var(--wr-tabs-indicator-width) - var(--wr-tabs-cap-foot))) calc(-1 * var(--wr-tabs-indicator-width))',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-feet-radius',
    '0px',
    '.wr-tabs__tab--active::after',
    'border-radius',
    'var(--wr-tabs-cap-feet-radius)',
  ],
  ['tabs', '.wr-tabs', '--wr-tabs-tab-radius', '0px', '.wr-tabs__tab', 'border-radius', 'var(--wr-tabs-tab-radius)'],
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

describe('tanakoike hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it('lists every hook the theme was given', () => {
    expect(HOOKS).toHaveLength(20);
    expect(new Set(HOOKS.map(([, , hook]) => hook)).size).toBe(20);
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

  it('registers the corners once, with the tokens, and lets no child inherit them', () => {
    const css = strip(compileSass("@use 'theme/styles';"));
    const registered = [...css.matchAll(/@property\s+(--[\w-]+)\s*\{([^}]*)\}/g)].filter(
      ([, name]) => name === '--wr-corners'
    );
    expect(registered).toHaveLength(1);
    const body = declarations(registered[0][2]);
    expect(body.get('syntax')).toMatch(/^['"]\*['"]$/);
    expect(body.get('inherits')).toBe('false');
    // Registered, never set: the fallback of the mixin is what an app gets.
    for (const rule of rules(css)) expect(declarations(rule.body).has('--wr-corners'), rule.selector).toBe(false);
  });

  it('falls back from the corners to the radius the mixin was given', () => {
    const css = compileSass("@use 'theme/styles' as t; .y { @include t.smooth-br(4px); }");
    expect(css).toContain('border-radius: var(--wr-corners, 4px)');
    expect(css).toContain('border-radius: var(--wr-corners, calc(4px * var(--wr-corner-scale)))');
    const button = compileSass("@use 'button/styles';");
    expect(button).toContain('border-radius: var(--wr-corners, var(--wr-btn-radius))');
  });

  it('keeps the tick inside its box until a theme moves it', () => {
    const mark = declared('checkbox', '.wr-checkbox__mark');
    // A reset that caps an svg at its box would cut a tick that is larger.
    expect(mark.get('max-width')).toBe('none');
    expect(mark.get('flex')).toBe('none');
  });

  it('leaves today its lamp where a closed day takes a mark', () => {
    const lamp = declared('calendar', '.wr-calendar__day--today::after');
    expect(lamp.get('content')).toBe('var(--wr-calendar-today-lamp)');
    expect(lamp.get('block-size')).toBe('var(--wr-calendar-today-lamp-size)');
  });
});

describe('tanakoike theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('tanakoike');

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
  const INK = 'var(--wr-tanakoike-ink)';
  const PAPER = 'var(--wr-tanakoike-paper)';
  const LINE = 'var(--wr-tanakoike-line)';
  const KRAFT = 'var(--wr-tanakoike-kraft)';
  const COAL = 'var(--wr-tanakoike-coal)';
  const MAIN = 'var(--wr-color-primary)';
  const MAIN_INK = 'var(--wr-color-primary-ink)';
  const MAIN_SOFT = 'var(--wr-color-primary-soft)';
  const BALL = 'var(--wr-tanakoike-ball)';

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/tanakoike']).toEqual({ sass: './themes/tanakoike/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-tanakoike', '1']]);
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
    expect(root.get('--wr-tanakoike-page')).toBe('light-dark(#ffffff, #161412)');
    expect(root.get('--wr-tanakoike-kraft')).toBe('light-dark(#dcb57b, #c79a5b)');
    expect(root.get('--wr-tanakoike-ink')).toBe('light-dark(#2a211c, #f2ede6)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    // Registered with the tokens and never declared: an `@property` is no rule.
    const known = new Set<string>(['--wr-corners']);
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const property of declarations(rule.body).keys()) known.add(property);
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-tanakoike-')) known.add(property);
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

  it('ships no font, and names the gothic of the system first', () => {
    expect(root.get('--wr-font-family-base')).toBe("'Avenir Next', 'Segoe UI', roboto, sans-serif");
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/tanakoike';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('has no shadow and no gradient of light: what floats is framed by the line', () => {
    expect(root.get('--wr-shadow-xs')).toBe('none');
    expect(root.get('--wr-shadow-sm')).toBe('none');
    expect(root.get('--wr-shadow-overlay')).toBe(`0 0 0 1px ${LINE}, -1px 1px 0 1px ${LINE}`);
    expect(root.get('--wr-shadow-float')).toBe(root.get('--wr-shadow-overlay'));
    expect(root.get('--wr-shadow-modal')).toBe(`0 0 0 3px ${LINE}, -1px 1px 0 3px ${LINE}`);
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!/shadow|ring|filter/.test(property)) continue;
        // A blur is the third length of a shadow, and none here is above zero.
        expect(value, `${rule.selector} ${property}`).not.toMatch(/-?\d+px -?\d+px [1-9]\d*px/);
      }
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
      ['--wr-tanakoike-ink', '--wr-tanakoike-page'],
      ['--wr-tanakoike-ink', '--wr-tanakoike-paper'],
      ['--wr-tanakoike-ink', '--wr-tanakoike-sunk'],
      ['--wr-tanakoike-ink', '--wr-tanakoike-tint'],
      ['--wr-tanakoike-coal', '--wr-tanakoike-kraft'],
      ['--wr-tanakoike-muted', '--wr-tanakoike-page'],
      ['--wr-tanakoike-muted', '--wr-tanakoike-paper'],
      ['--wr-tanakoike-muted', '--wr-tanakoike-sunk'],
      ['--wr-tanakoike-on-night', '--wr-tanakoike-night'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-tanakoike-page'],
        [`--wr-color-${role}-ink`, '--wr-tanakoike-paper'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-darker`],
        [`--wr-tanakoike-${role}-on-night`, '--wr-tanakoike-night'],
        ['--wr-tanakoike-ink', `--wr-color-${role}-soft`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the line, and the plane of every role but turmeric, at 3 to 1 on the page', () => {
    const [pageLight, pageDark] = colours('--wr-tanakoike-page');
    const marks = ['--wr-tanakoike-line', '--wr-border-strong', '--wr-color-warning-ink'];
    for (const role of ROLES) if (role !== 'warning') marks.push(`--wr-color-${role}`);
    for (const mark of marks) {
      const [light, dark] = colours(mark);
      expect(contrast(light, pageLight), `${mark}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, pageDark), `${mark}, dark`).toBeGreaterThanOrEqual(3);
    }
  });

  it('draws the line of turmeric in its ink, which the plane cannot carry on white', () => {
    const [light] = colours('--wr-color-warning');
    expect(contrast(light, '#ffffff')).toBeLessThan(3);
    expect(
      themeOf(
        '.wr-tag:is(.wr-tag--warning, [color=warning]):is(.wr-tag--outlined, [outlined]:not([outlined=false]))'
      ).get('--wr-tag-border')
    ).toBe('var(--wr-color-warning-ink)');
  });

  it('draws arcs, and keeps every radius token one length', () => {
    expect(root.get('--wr-corner-shape')).toBe('round');
    expect(root.get('--wr-corner-scale')).toBe('1');
    for (const [name, value] of root) {
      if (/^--wr-(border|control)-radius-/.test(name)) expect(value, name).toMatch(/^[\d.]+rem$/);
    }
  });

  it('gives a button uneven corners that change under the pointer and under a press', () => {
    const corner = (selector: string): string | undefined => themeOf(selector).get('--wr-corners');
    const rest = corner('.wr-btn:not(.wr-btn--pill)');
    expect(rest).toBe('var(--wr-tanakoike-a)');
    expect(root.get('--wr-tanakoike-a')).toBe('17px 22px 16px 25px / 23px 16px 25px 18px');
    const states = themed
      .filter(rule => rule.selector.includes('.wr-btn:not(.wr-btn--pill)') && !rule.media)
      .map(rule => declarations(rule.body).get('--wr-corners'))
      .filter(value => value !== undefined);
    expect(states).toContain('var(--wr-tanakoike-b)');
    expect(states).toContain('var(--wr-tanakoike-c)');
  });

  it('draws the brush as a pixel more along the bottom and the left of an even border', () => {
    const button = themeOf('.wr-btn');
    expect(button.get('--wr-btn-shadow')).toBe('inset 1px -1px 0 0 var(--wr-btn-border)');
    expect(button.get('--wr-btn-focus-shadow')).toBe('inset 1px -1px 0 0 var(--wr-btn-border)');
    expect(root.get('--wr-tanakoike-ring')).toBe(`inset 1px -1px 0 0 ${LINE}`);
    expect(root.get('--wr-tanakoike-ring-focus')).toBe(`inset 0 0 0 2px ${MAIN_INK}, inset 1px -1px 0 2px ${MAIN_INK}`);
  });

  it('keeps a button that is off at full opacity, and leaves a loading one its colours', () => {
    const off = themeOf(`.wr-btn${OFF}`);
    expect(off.get('--wr-disabled-opacity')).toBe('1');
    expect(off.get('--wr-btn-bg')).toBe('var(--wr-tanakoike-sunk)');
    expect(themeOf('.wr-btn.wr-btn--loading').get('--wr-disabled-opacity')).toBe('1');
  });

  it('rounds the outer corners of a group, and thickens the left of its first button only', () => {
    const grouped = themeOf(GROUPED);
    expect(grouped.get('--wr-btn-group-start-start-radius')).toBe('17px 23px');
    expect(grouped.get('--wr-btn-group-end-end-radius')).toBe('16px 25px');
    const mirrored = themeOf(`${GROUPED}:dir(rtl)`);
    expect(mirrored.get('--wr-btn-group-start-start-radius')).toBe(grouped.get('--wr-btn-group-start-end-radius'));
    expect(mirrored.get('--wr-btn-group-end-start-radius')).toBe(grouped.get('--wr-btn-group-end-end-radius'));
    expect(themeOf(`${GROUPED}:not(:first-child)`).get('--wr-btn-shadow')).toBe(
      'inset 0 -1px 0 0 var(--wr-btn-border)'
    );
  });

  it('circles what is on in the ink of the theme, on its tint', () => {
    const box = themeOf('.wr-checkbox:is(.wr-checkbox--checked, .wr-checkbox--indeterminate)');
    expect(box.get('--wr-checkbox-bg')).toBe(MAIN_SOFT);
    expect(box.get('--wr-checkbox-border')).toBe(MAIN_INK);
    expect(box.get('--wr-checkbox-mark')).toBe(MAIN_INK);
    const radio = themeOf('.wr-radio.wr-radio--checked');
    expect(radio.get('--wr-radio-bg')).toBe(MAIN_SOFT);
    expect(radio.get('--wr-radio-border')).toBe(MAIN_INK);
    const day = themeOf('.wr-calendar :is(.wr-calendar__day--selected, .wr-calendar__chip--selected)');
    expect(day.get('--wr-calendar-accent')).toBe(MAIN_SOFT);
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent-contrast')).toBe(MAIN_INK);
  });

  it('lets the tick reach out of its box', () => {
    const box = themeOf('.wr-checkbox');
    expect(box.get('--wr-checkbox-mark-size')).toBe('calc(var(--wr-checkbox-size) * 1.78)');
    expect(box.get('--wr-checkbox-mark-shift')).toBe(
      'calc(var(--wr-checkbox-size) * 0.25) calc(var(--wr-checkbox-size) * -0.125)'
    );
  });

  it('fills a checked radio that has an icon, which has no dot to show', () => {
    const checked = themeOf('.wr-radio.wr-radio--checked');
    expect(checked.get('--wr-radio-bg')).toBe(MAIN_SOFT);
    expect(checked.get('--wr-radio-icon-color')).toBe(MAIN_INK);
    // The component fills that one with the primary, at a lower specificity.
    expect(declared('radio', '.wr-radio--has-icon.wr-radio--checked').get('--wr-radio-bg')).toBe(MAIN);
  });

  it('makes a switch that is on a plane of the theme with a white knob', () => {
    const on = themeOf('.wr-switch.wr-switch--checked');
    expect(on.get('--wr-switch-bg')).toBe(MAIN);
    expect(on.get('--wr-switch-thumb')).toBe('#ffffff');
    expect(on.get('--wr-switch-track-shadow')).toBe('none');
    expect(themeOf('.wr-switch').get('--wr-switch-thumb')).toBe(LINE);
  });

  it('draws a calendar with a stroke under today and a cross over a closed day', () => {
    const calendar = themeOf('.wr-calendar');
    expect(calendar.get('--wr-corners')).toBe('var(--wr-tanakoike-big)');
    expect(calendar.get('--wr-calendar-day-radius')).toBe(BALL);
    expect(calendar.get('--wr-calendar-today-lamp')).toBe("''");
    expect(calendar.get('--wr-calendar-today-lamp-width')).toBe('18px');
    expect(calendar.get('--wr-calendar-today-lamp-size')).toBe('3px');
    expect(calendar.get('--wr-calendar-disabled-mark')).toBe("''");
    expect(calendar.get('--wr-calendar-disabled-mark-bg')).toContain('to top right');
    expect(calendar.get('--wr-calendar-disabled-mark-bg')).toContain('to bottom right');
    // The mark says closed, so the day is not dimmed as well.
    expect(themeOf('.wr-calendar .wr-calendar__day:disabled').get('--wr-disabled-opacity')).toBe('1');
  });

  it('lays one stroke under the open tab, across a hair that runs with the tabs', () => {
    const strip = themeOf('.wr-tabs:not(.wr-tabs--vertical)');
    expect(strip.get('--wr-tabs-border')).toBe('transparent');
    expect(strip.get('--wr-tabs-strip-bg')).toContain('local');
    expect(strip.get('--wr-tabs-cap')).toBe("''");
    expect(strip.get('--wr-tabs-cap-foot')).toBe('6px');
    expect(strip.get('--wr-tabs-cap-feet')).toBe(MAIN_INK);
    expect(strip.get('--wr-tabs-cap-feet-inset')).toBe('10px');
    expect(strip.get('--wr-tabs-cap-feet-radius')).toBe('40% 60% 55% 45% / 60% 50% 70% 40%');
    // A column of tabs keeps the plain line of the component.
    expect(themeOf('.wr-tabs').get('--wr-tabs-indicator')).toBe(MAIN_INK);
  });

  it('thickens the way done, and leaves the line ahead of the current step a hair', () => {
    const stepper = '.wr-stepper .wr-stepper__header';
    expect(themeOf(`${stepper}--completed .wr-stepper__connector`).get('--wr-stepper-connector-width')).toBe('7px');
    expect(themeOf('.wr-stepper').get('--wr-stepper-connector-width')).toBe('3px');
    expect(
      themeOf(`${stepper}:not(.wr-stepper__header--completed) .wr-stepper__connector`).get('--wr-stepper-accent')
    ).toBe('var(--wr-tanakoike-hair)');
    expect(themeOf('.wr-stepper').get('--wr-stepper-indicator-radius')).toBe(BALL);
  });

  it('puts the sign of an alert on a plane of its role, and the words on its tint', () => {
    for (const role of ROLES) {
      const alert = themeOf(`.wr-alert.wr-alert--${role}`);
      expect(alert.get('--wr-alert-bg')).toBe(`var(--wr-color-${role}-soft)`);
      expect(alert.get('--wr-alert-icon-bg')).toBe(`var(--wr-color-${role})`);
      expect(alert.get('--wr-alert-icon-color')).toBe(`var(--wr-color-${role}-contrast)`);
      expect(alert.get('--wr-alert-title')).toBe(INK);
    }
    const neutral = themeOf('.wr-alert.wr-alert--neutral');
    expect(neutral.get('--wr-alert-icon-bg')).toBe(KRAFT);
    expect(neutral.get('--wr-alert-icon-color')).toBe(COAL);
    expect(themeOf('.wr-alert').get('--wr-alert-border-width')).toBe('0px');
  });

  it('turns the plane of an alert to the other side in RTL', () => {
    expect(themeOf('.wr-alert').get('--wr-alert-icon-radius')).toBe('26px 0 0 35px / 34px 0 0 27px');
    expect(themeOf('.wr-alert:dir(rtl)').get('--wr-alert-icon-radius')).toBe('0 33px 24px 0 / 0 25px 35px 0');
  });

  it('gives what stands on the night plate colours of its own', () => {
    const toast = themeOf('.wr-toast');
    expect(toast.get('--wr-toast-bg')).toBe('var(--wr-tanakoike-night)');
    expect(toast.get('--wr-toast-title')).toBe('var(--wr-tanakoike-on-night)');
    expect(toast.get('--wr-focus-ring-color')).toBe('var(--wr-tanakoike-on-night)');
    expect(toast.get('--wr-toast-action-color')).toBe('var(--wr-tanakoike-primary-on-night)');
    for (const role of ROLES) {
      expect(themeOf(`.wr-toast.wr-toast--${role}`).get('--wr-toast-accent')).toBe(
        `var(--wr-tanakoike-${role}-on-night)`
      );
    }
    const tooltip = themeOf('.wr-tooltip:not(.wr-chart-tooltip)');
    expect(tooltip.get('--wr-tooltip-bg')).toBe('var(--wr-tanakoike-night)');
    expect(tooltip.get('--wr-tooltip-color')).toBe('var(--wr-tanakoike-on-night)');
  });

  it('keeps the arrow of a panel past the curve of its corner, and nearer on a tooltip', () => {
    expect(root.get('--wr-overlay-arrow-inset')).toBe('1.75rem');
    expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-overlay-arrow-inset')).toBe('0.75rem');
  });

  it('makes a tag a label on the tint of its role, and cardboard with no role', () => {
    const tag = themeOf('.wr-tag');
    expect(tag.get('--wr-tag-bg')).toBe(KRAFT);
    expect(tag.get('--wr-tag-color')).toBe(COAL);
    for (const role of ROLES) {
      const toned = themeOf(`.wr-tag:is(.wr-tag--${role}, [color=${role}])`);
      expect(toned.get('--wr-tag-bg')).toBe(`var(--wr-color-${role}-soft)`);
      expect(toned.get('--wr-tag-color')).toBe(`var(--wr-color-${role}-ink)`);
    }
    expect(themeOf(':is(.wr-table__tr--selected, .wr-list__item--selected) .wr-tag').get('--wr-tag-bg')).toBe(PAPER);
  });

  it('makes a menu a sheet of cardboard whose current row is a paper label', () => {
    const sidebar = themeOf('.wr-sidebar');
    expect(sidebar.get('--wr-sidebar-bg')).toBe('light-dark(#dcb57b, #2b241b)');
    // The current row is paper, so the panel of a collapsed group is not.
    expect(sidebar.get('--wr-sidebar-panel-bg')).toBe('var(--wr-sidebar-bg)');
    expect(sidebar.get('--wr-sidebar-row-active-bg')).toBe(PAPER);
    expect(sidebar.get('--wr-sidebar-row-nested-active-bg')).toBe(PAPER);
    expect(sidebar.get('--wr-sidebar-row-active-color')).toBe(INK);
    expect(contrast('#2a211c', '#dcb57b')).toBeGreaterThanOrEqual(4.5);
    expect(contrast('#f2ede6', '#2b241b')).toBeGreaterThanOrEqual(4.5);
  });

  it('draws the first line of a chart thick, and keeps the shared stroke thin', () => {
    expect(themeOf('.wr-line-chart').get('--wr-line-chart-line-width')).toBe('6px');
    expect(themeOf('.wr-line-chart').get('--wr-line-chart-rest-line-width')).toBe('3px');
    expect(root.has('--wr-chart-stroke')).toBe(false);
    expect(themeOf('.wr-donut-chart').get('--wr-donut-chart-slice-gap-width')).toBe('3px');
  });

  it('names eight chart colours, each apart from the page', () => {
    const [pageLight, pageDark] = colours('--wr-tanakoike-page');
    const seen = new Set<string>();
    for (let index = 1; index <= 8; index++) {
      const [light, dark] = colours(`--wr-chart-${index}`);
      seen.add(light);
      expect(contrast(light, pageLight), `chart ${index}, light`).toBeGreaterThanOrEqual(2.2);
      expect(contrast(dark, pageDark), `chart ${index}, dark`).toBeGreaterThanOrEqual(3);
    }
    expect(seen.size).toBe(8);
    expect(root.get('--wr-chart-1')).toBe('light-dark(#9c2329, #cf4a52)');
    expect(root.get('--wr-chart-8')).toBe('light-dark(#008c82, #0fa39a)');
  });

  it('turns the field material to the fault inside an invalid field', () => {
    const invalid = themed.find(
      rule => rule.selector.includes('.wr-form-field--invalid') && declarations(rule.body).has('--wr-tanakoike-edge')
    );
    expect(invalid).toBeDefined();
    expect(declarations(invalid?.body ?? '').get('--wr-tanakoike-edge')).toBe('var(--wr-color-danger)');
  });

  it('frames a dialog with the thickest line and the corners of a window', () => {
    const dialog = themeOf('.wr-dialog-panel');
    expect(dialog.get('--wr-corners')).toBe('var(--wr-tanakoike-window)');
    expect(dialog.get('--wr-dialog-panel-border')).toBe(LINE);
    expect(root.get('--wr-tanakoike-window')).toBe('34px 42px 31px 47px / 43px 32px 46px 35px');
  });

  it('darkens the hair and the muted text under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-tanakoike-hair')).toBe('light-dark(#8a7d72, #8c8176)');
    expect(set.get('--wr-tanakoike-muted')).toBe('light-dark(#4a3f38, #d3cac0)');
    expect(set.get('--wr-tanakoike-edge-off')).toBe('var(--wr-tanakoike-muted)');
    expect(contrast('#8a7d72', '#ffffff')).toBeGreaterThanOrEqual(3);
    expect(contrast('#8c8176', '#161412')).toBeGreaterThanOrEqual(3);

    // The words of a role on its own tint.
    for (const role of ['primary', 'danger', 'warning', 'success', 'info']) {
      const name = `--wr-color-${role}-ink`;
      const inks = (set.get(name) ?? root.get(name) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      const tints = (root.get(`--wr-color-${role}-soft`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, name).toHaveLength(2);
      inks.forEach((ink, scheme) => expect(contrast(ink, tints[scheme]), `${name} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });

  it('leaves the shape of a rounded control alone', () => {
    const shaped = themed.filter(
      rule =>
        /wr-(select|cascader)__trigger|wr-input-otp__cell/.test(rule.selector) && rule.body.includes('--wr-corners')
    );
    expect(shaped.length).toBeGreaterThan(5);
    for (const rule of shaped) expect(rule.selector).toMatch(/:not\([^)]*--rounded/);
  });
});
