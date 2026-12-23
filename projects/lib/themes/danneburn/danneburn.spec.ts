import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `danneburn` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute,
 * and each state it restyles is restated. A shape that did not exist before is
 * a pseudo-element whose `content` is a hook, `none` until a theme sets it.
 */

/** A button that is off: a loading one keeps its colours. */
const OFF = ':is(:is([disabled], :disabled, .wr-btn--aria-disabled):not(.wr-btn--loading))';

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
    'alert',
    '.wr-alert',
    '--wr-alert-icon-border',
    '0',
    ':where(.wr-alert__icon)',
    'border',
    'var(--wr-alert-icon-border)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-radius',
    '0',
    ':where(.wr-alert__icon)',
    'border-radius',
    'var(--wr-alert-icon-radius)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-border-style',
    'solid',
    '.wr-btn',
    'border',
    'var(--wr-btn-border-width) var(--wr-btn-border-style) var(--wr-btn-border)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp',
    'none',
    '.wr-calendar__day--today::after',
    'content',
    'var(--wr-calendar-today-lamp)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp-size',
    '0px',
    '.wr-calendar__day--today::after',
    'block-size',
    'var(--wr-calendar-today-lamp-size)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp-offset',
    '0px',
    '.wr-calendar__day--today::after',
    'inset-block-end',
    'var(--wr-calendar-today-lamp-offset)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-lamp-color',
    'currentcolor',
    '.wr-calendar__day--today::after',
    'background',
    'var(--wr-calendar-today-lamp-color)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-outline',
    'none',
    '.wr-calendar__day--in-range::before, .wr-calendar__day--range-start::before, .wr-calendar__day--range-end::before',
    'content',
    'var(--wr-calendar-range-outline)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-outline-border',
    '0',
    '.wr-calendar__day--in-range::before, .wr-calendar__day--range-start::before, .wr-calendar__day--range-end::before',
    'border-block',
    'var(--wr-calendar-range-outline-border)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-outline-radius',
    '0px',
    '.wr-calendar__day--range-start::before',
    'border-start-start-radius',
    'var(--wr-calendar-range-outline-radius)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-outline-inset',
    '0px',
    '.wr-calendar__day--in-range::before, .wr-calendar__day--range-start::before, .wr-calendar__day--range-end::before',
    'inset',
    'var(--wr-calendar-range-outline-inset) 0',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-dot-width',
    'var(--wr-chart-legend-dot-size)',
    '.wr-chart-legend__swatch--dot',
    'width',
    'var(--wr-chart-legend-dot-width)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart',
    '--wr-line-chart-end-size',
    '0px',
    '.wr-line-chart__end',
    'stroke-width',
    'var(--wr-line-chart-end-size)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart__end',
    '--wr-line-chart-end-color',
    'var(--wr-line-chart-series-color)',
    '.wr-line-chart__end',
    'stroke',
    'var(--wr-line-chart-end-color)',
  ],
  [
    'input',
    '.wr-input',
    '--wr-input-border-style',
    'solid',
    '.wr-input',
    'border',
    'var(--wr-input-border-width) var(--wr-input-border-style) var(--wr-input-border)',
  ],
  [
    'input',
    '.wr-input-group',
    '--wr-input-group-border-width',
    '1px',
    '.wr-input-group',
    'border',
    'var(--wr-input-group-border-width) var(--wr-input-group-border-style) var(--wr-input-group-border)',
  ],
  [
    'input',
    '.wr-input-group',
    '--wr-input-group-border-style',
    'solid',
    '.wr-input-group',
    'border',
    'var(--wr-input-group-border-width) var(--wr-input-group-border-style) var(--wr-input-group-border)',
  ],
  [
    'knob',
    '.wr-knob',
    '--wr-knob-handle-border',
    'none',
    ':where(.wr-knob__handle)',
    'stroke',
    'var(--wr-knob-handle-border)',
  ],
  [
    'knob',
    '.wr-knob',
    '--wr-knob-handle-border-width',
    '0',
    ':where(.wr-knob__handle)',
    'stroke-width',
    'var(--wr-knob-handle-border-width)',
  ],
  [
    'knob',
    '.wr-knob__surface',
    '--wr-knob-handle-radius',
    'calc(var(--wr-knob-stroke, 8) * 0.5px)',
    ':where(.wr-knob__handle)',
    'r',
    'var(--wr-knob-handle-radius)',
  ],
  [
    'knob',
    '.wr-knob__surface',
    '--wr-knob-handle-color',
    'var(--wr-knob-value-color)',
    ':where(.wr-knob__handle)',
    'fill',
    'var(--wr-knob-handle-color)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-overflow',
    'hidden',
    '.wr-progress',
    'overflow',
    'var(--wr-progress-overflow)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-lamp',
    'none',
    '.wr-progress__bar::after',
    'content',
    'var(--wr-progress-lamp)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-lamp-size',
    '0px',
    '.wr-progress__bar::after',
    'inset-block-start',
    'calc(50% - var(--wr-progress-lamp-size) / 2)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-lamp-bg',
    'currentcolor',
    '.wr-progress__bar::after',
    'background',
    'var(--wr-progress-lamp-bg)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-lamp-border',
    '0',
    '.wr-progress__bar::after',
    'border',
    'var(--wr-progress-lamp-border)',
  ],
  [
    'select',
    '.wr-select',
    '--wr-select-border-width',
    '1px',
    '.wr-select__trigger',
    'border',
    'var(--wr-select-border-width) var(--wr-select-border-style) var(--wr-select-border)',
  ],
  [
    'select',
    '.wr-select',
    '--wr-select-border-style',
    'solid',
    '.wr-select__trigger',
    'border',
    'var(--wr-select-border-width) var(--wr-select-border-style) var(--wr-select-border)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-active-lamp',
    'none',
    '.wr-sidebar__row--active .wr-sidebar__title::before',
    'content',
    'var(--wr-sidebar-row-active-lamp)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-active-lamp-size',
    '0px',
    '.wr-sidebar__row--active .wr-sidebar__title::before',
    'inline-size',
    'var(--wr-sidebar-row-active-lamp-size)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-active-lamp-gap',
    '0px',
    '.wr-sidebar__row--active .wr-sidebar__title::before',
    'margin-inline-end',
    'var(--wr-sidebar-row-active-lamp-gap)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-row-active-lamp-color',
    'currentcolor',
    '.wr-sidebar__row--active .wr-sidebar__title::before',
    'background',
    'var(--wr-sidebar-row-active-lamp-color)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-clip',
    'none',
    '.wr-table__tr--selected, .wr-table__tr--selected:hover',
    'clip-path',
    'var(--wr-table-row-clip)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap',
    'none',
    '.wr-tabs__tab--active::before, .wr-tabs__tab--active::after',
    'content',
    'var(--wr-tabs-cap)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-border',
    '0',
    '.wr-tabs__tab--active::before',
    'border',
    'var(--wr-tabs-cap-border)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-radius',
    '0px',
    '.wr-tabs__tab--active::before',
    'border-start-start-radius',
    'var(--wr-tabs-cap-radius)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-foot',
    '0px',
    '.wr-tabs__tab--active::before',
    'inset',
    '0 0 calc(var(--wr-tabs-cap-foot) - var(--wr-tabs-indicator-width) - 1px)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-cap-feet',
    'none',
    '.wr-tabs__tab--active::after',
    'background',
    'var(--wr-tabs-cap-feet)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-strip-padding',
    '0px',
    '.wr-tabs__strip',
    'padding-inline',
    'var(--wr-tabs-strip-padding)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-lamp',
    'none',
    '.wr-tabs__tab--active .wr-tabs__tab-label::before',
    'content',
    'var(--wr-tabs-lamp)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-lamp-size',
    '0px',
    '.wr-tabs__tab--active .wr-tabs__tab-label::before',
    'inline-size',
    'var(--wr-tabs-lamp-size)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-lamp-gap',
    '0px',
    '.wr-tabs__tab--active .wr-tabs__tab-label::before',
    'margin-inline-end',
    'var(--wr-tabs-lamp-gap)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-lamp-color',
    'currentcolor',
    '.wr-tabs__tab--active .wr-tabs__tab-label::before',
    'background',
    'var(--wr-tabs-lamp-color)',
  ],
  [
    'textarea',
    '.wr-textarea',
    '--wr-textarea-border-width',
    '1px',
    '.wr-textarea',
    'border',
    'var(--wr-textarea-border-width) var(--wr-textarea-border-style) var(--wr-textarea-border)',
  ],
  [
    'textarea',
    '.wr-textarea',
    '--wr-textarea-border-style',
    'solid',
    '.wr-textarea',
    'border',
    'var(--wr-textarea-border-width) var(--wr-textarea-border-style) var(--wr-textarea-border)',
  ],
  ['tabs', '.wr-tabs', '--wr-tabs-strip-bg', 'none', '.wr-tabs__strip', 'background', 'var(--wr-tabs-strip-bg)'],
  [
    'breadcrumbs',
    '.wr-breadcrumbs',
    '--wr-breadcrumbs-link-decoration',
    'none',
    '.wr-breadcrumbs__link',
    'text-decoration',
    'var(--wr-breadcrumbs-link-decoration)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-weekday-text-transform',
    'uppercase',
    '.wr-calendar__weekday',
    'text-transform',
    'var(--wr-calendar-weekday-text-transform)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart',
    '--wr-line-chart-end-ring-width',
    '0px',
    '.wr-line-chart__end-ring',
    'stroke-width',
    'calc(var(--wr-line-chart-end-size) + 2 * var(--wr-line-chart-end-ring-width))',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-error-lamp',
    'none',
    '.wr-form-field__errors > .wr-form-error::before',
    'content',
    'var(--wr-form-field-error-lamp)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-error-lamp-size',
    '0px',
    '.wr-form-field__errors > .wr-form-error::before',
    'inline-size',
    'var(--wr-form-field-error-lamp-size)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-error-lamp-gap',
    '0px',
    '.wr-form-field__errors > .wr-form-error::before',
    'margin-inline-end',
    'var(--wr-form-field-error-lamp-gap)',
  ],
  [
    'input-otp',
    '.wr-input-otp',
    '--wr-input-otp-caret-color',
    'auto',
    '.wr-input-otp__cell',
    'caret-color',
    'var(--wr-input-otp-caret-color)',
  ],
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

describe('danneburn hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it('lists every hook the theme was given', () => {
    expect(HOOKS).toHaveLength(53);
    expect(new Set(HOOKS.map(([, , hook]) => hook)).size).toBe(53);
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
    expect(HOOKS.filter(([, , , , , property]) => property === 'content')).toHaveLength(7);
  });

  it('keeps the squircle as the corner of the default look', () => {
    const tokens = declared('theme', ':root');
    expect(tokens.get('--wr-corner-shape')).toBe('squircle');
    expect(tokens.get('--wr-corner-scale')).toBe('1.85');
    const css = compileSass("@use 'button/styles';");
    expect(css).toContain('border-radius: var(--wr-corners, calc(var(--wr-btn-radius) * var(--wr-corner-scale)))');
    expect(css).not.toContain('* 1.85');
  });

  it('reads at zero specificity what an app may set with an element rule', () => {
    for (const [entry, reader] of [
      ['alert', ':where(.wr-alert__icon)'],
      ['knob', ':where(.wr-knob__handle)'],
    ]) {
      expect(declared(entry, reader).size, reader).toBeGreaterThan(0);
    }
  });

  it('clips a sweeping bar whatever the theme says, and gives it no lamp', () => {
    expect(declared('progress', '.wr-progress--indeterminate').get('overflow')).toBe('hidden');
    expect(declared('progress', '.wr-progress--indeterminate .wr-progress__bar::after').get('content')).toBe('none');
  });

  it('gives a column of tabs no cap, which stands on a line under the strip', () => {
    expect(
      declared(
        'tabs',
        '.wr-tabs--vertical .wr-tabs__tab--active::before, .wr-tabs--vertical .wr-tabs__tab--active::after'
      ).get('content')
    ).toBe('none');
  });

  it('lays a foot of the cap on the side line of the cap, so the joint shows no step', () => {
    expect(declared('tabs', '.wr-tabs').get('--wr-tabs-cap-feet-inset')).toBe(
      'calc(var(--wr-tabs-indicator-width) - var(--wr-tabs-cap-foot))'
    );
    expect(declared('tabs', '.wr-tabs__tab--active::after').get('inset')).toBe(
      'auto var(--wr-tabs-cap-feet-inset) calc(-1 * var(--wr-tabs-indicator-width))'
    );
  });

  it('sets the arrow of a panel in by a token', () => {
    expect(declared('theme', ':root').get('--wr-overlay-arrow-inset')).toBe('0.625rem');
    expect(declared('popover', '.wr-popover-overlay--bottom-start > *::after').get('inset-inline-start')).toBe(
      'var(--wr-overlay-arrow-inset)'
    );
  });

  it('cuts a row under the pointer to the same outline as a selected one', () => {
    expect(declared('table', '.wr-table__tr--link:hover, .wr-table__tr--clickable:hover').get('clip-path')).toBe(
      'var(--wr-table-row-clip)'
    );
  });
});

describe('danneburn theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('danneburn');

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value);
    if (pair) return [pair[1], pair[2]];
    expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
    return [value, value];
  };

  const INK = 'var(--wr-danneburn-ink)';
  const PAGE = 'var(--wr-danneburn-page)';
  const RED = 'var(--wr-danneburn-red)';
  const SILVER = 'var(--wr-danneburn-silver)';

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/danneburn']).toEqual({ sass: './themes/danneburn/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-danneburn', '1']]);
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
    expect(root.get('--wr-danneburn-page')).toBe('light-dark(#ffffff, #0b0c0d)');
    expect(root.get('--wr-danneburn-silver')).toBe('light-dark(#eceded, #1c1e20)');
    expect(root.get('--wr-danneburn-ink')).toBe('light-dark(#111214, #f3f3f1)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    const known = new Set<string>();
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const property of declarations(rule.body).keys()) known.add(property);
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-danneburn-')) known.add(property);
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

  it('ships no font, and names the grotesque of the system first', () => {
    expect(root.get('--wr-font-family-base')).toBe("'Helvetica Neue', helvetica, 'Segoe UI', arial, sans-serif");
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/danneburn';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('draws arcs, not squircles, so a capsule ends in a half circle', () => {
    expect(root.get('--wr-corner-shape')).toBe('round');
    expect(root.get('--wr-corner-scale')).toBe('1');
    expect(themeOf('.wr-btn').get('--wr-btn-corner-shape')).toBe('round');
  });

  it('has no shadow: what floats is framed by the line', () => {
    expect(root.get('--wr-shadow-xs')).toBe('none');
    expect(root.get('--wr-shadow-sm')).toBe('none');
    expect(root.get('--wr-danneburn-frame')).toBe(`0 0 0 1px ${INK}`);
    expect(root.get('--wr-shadow-overlay')).toBe('var(--wr-danneburn-frame)');
    expect(root.get('--wr-shadow-float')).toBe('var(--wr-danneburn-frame)');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toMatch(/\d+px \d+px \d+px/);
      }
    }
  });

  it('makes the primary ink and keeps the red of the main action private', () => {
    expect(root.get('--wr-color-primary')).toBe(INK);
    expect(root.get('--wr-color-primary-contrast')).toBe(PAGE);
    expect(root.get('--wr-danneburn-red')).toBe('#d9331f');
    expect(root.get('--wr-focus-ring-color')).toBe(RED);
    expect(themeOf('.wr-checkbox:is(.wr-checkbox--checked, .wr-checkbox--indeterminate)').get('--wr-checkbox-bg')).toBe(
      INK
    );
    expect(themeOf('.wr-switch.wr-switch--checked').get('--wr-switch-bg')).toBe(INK);
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-danneburn-ink', '--wr-danneburn-page'],
      ['--wr-danneburn-ink', '--wr-danneburn-silver'],
      ['--wr-danneburn-ink', '--wr-danneburn-silver-2'],
      ['--wr-danneburn-page', '--wr-danneburn-ink'],
      ['--wr-danneburn-muted', '--wr-danneburn-page'],
      ['--wr-danneburn-muted', '--wr-danneburn-silver'],
      ['--wr-danneburn-red-ink', '--wr-danneburn-page'],
      ['--wr-danneburn-red-ink', '--wr-danneburn-silver'],
      ['--wr-danneburn-red-contrast', '--wr-danneburn-red'],
      ['--wr-danneburn-on-ink', '--wr-danneburn-ink'],
      ['--wr-danneburn-success-on-ink', '--wr-danneburn-ink'],
      ['--wr-danneburn-warning-on-ink', '--wr-danneburn-ink'],
      ['--wr-danneburn-danger-on-ink', '--wr-danneburn-ink'],
      ['--wr-color-success-ink', '--wr-danneburn-page'],
      ['--wr-color-warning-ink', '--wr-danneburn-page'],
      ['--wr-color-success-ink', '--wr-danneburn-silver'],
      ['--wr-color-warning-ink', '--wr-danneburn-silver'],
      ['--wr-color-primary-contrast', '--wr-color-primary-dark'],
      ['--wr-color-primary-contrast', '--wr-color-primary-darker'],
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the line and every lamp at 3 to 1 on the page and on silver, light and dark', () => {
    for (const ground of ['--wr-danneburn-page', '--wr-danneburn-silver']) {
      const [groundLight, groundDark] = colours(ground);
      for (const mark of ['--wr-danneburn-ink', '--wr-danneburn-red', '--wr-danneburn-green']) {
        const [light, dark] = colours(mark);
        expect(contrast(light, groundLight), `${mark} on ${ground}, light`).toBeGreaterThanOrEqual(3);
        expect(contrast(dark, groundDark), `${mark} on ${ground}, dark`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('keeps the edge of a box at 3 to 1 on the page', () => {
    const [pageLight, pageDark] = colours('--wr-danneburn-page');
    const [light, dark] = colours('--wr-border-strong');
    expect(contrast(light, pageLight)).toBeGreaterThanOrEqual(3);
    expect(contrast(dark, pageDark)).toBeGreaterThanOrEqual(3);
  });

  it('dashes a disabled button at full opacity, and leaves a loading one its colours', () => {
    const off = themeOf(`.wr-btn${OFF}`);
    expect(off.get('--wr-btn-border-style')).toBe('dashed');
    expect(off.get('--wr-disabled-opacity')).toBe('1');
    expect(themeOf('.wr-btn.wr-btn--loading').get('--wr-disabled-opacity')).toBe('1');
    expect(themeOf('.wr-btn.wr-btn--loading').has('--wr-btn-border-style')).toBe(false);
  });

  it('dashes every disabled field, each on the element that draws its line', () => {
    expect(themeOf('.wr-input:disabled').get('--wr-input-border-style')).toBe('dashed');
    expect(themeOf('.wr-input-group:has(> .wr-input:disabled)').get('--wr-input-group-border-style')).toBe('dashed');
    expect(themeOf('.wr-select.wr-select--disabled').get('--wr-select-border-style')).toBe('dashed');
    expect(
      themeOf('.wr-textarea:not(.wr-comment-composer__field).wr-textarea--disabled').get('--wr-textarea-border-style')
    ).toBe('dashed');
  });

  it('fills a field with silver and no line, and gives it the line in focus', () => {
    expect(root.get('--wr-danneburn-field')).toBe(SILVER);
    expect(root.get('--wr-danneburn-edge')).toBe('transparent');
    expect(root.get('--wr-danneburn-edge-focus')).toBe(INK);
    expect(root.get('--wr-danneburn-ring-focus')).toBe(`inset 0 0 0 1px ${INK}`);
    expect(themeOf('.wr-select .wr-select__trigger').get('--wr-focus-ring-width')).toBe('0px');
  });

  it('turns the field material red inside an invalid field, and white inside a silver panel', () => {
    const invalid = themeOf(
      ':is(.wr-form-item--error, .wr-form-field--invalid, .wr-date-picker.wr-date-picker--invalid, .wr-date-range-picker.wr-date-range-picker--invalid)'
    );
    expect(invalid.get('--wr-danneburn-edge')).toBe(RED);
    expect(invalid.get('--wr-danneburn-edge-focus')).toBe(RED);
    expect(invalid.get('--wr-danneburn-field')).toBe(PAGE);
    const panel = themeOf(':is(.wr-alert, .wr-table__tr--selected, .wr-list__item--selected)');
    expect(panel.get('--wr-danneburn-field')).toBe(PAGE);
    expect(panel.get('--wr-danneburn-edge')).toBe('var(--wr-danneburn-hair)');
  });

  it('burns a red lamp on what is on or current', () => {
    for (const [selector, hook] of [
      ['.wr-tabs', '--wr-tabs-lamp'],
      ['.wr-sidebar', '--wr-sidebar-row-active-lamp'],
      ['.wr-calendar', '--wr-calendar-today-lamp'],
      ['.wr-progress:not(.wr-progress--indeterminate)', '--wr-progress-lamp'],
    ]) {
      expect(themeOf(selector).get(hook), hook).toBe("''");
    }
    expect(themeOf('.wr-tabs').get('--wr-tabs-lamp-color')).toBe(RED);
    expect(themeOf('.wr-sidebar').get('--wr-sidebar-row-active-lamp-color')).toBe(RED);
    expect(themeOf('.wr-calendar').get('--wr-calendar-today-lamp-color')).toBe(RED);
    expect(themeOf('.wr-knob .wr-knob__surface').get('--wr-knob-handle-color')).toBe(RED);
  });

  it('lets a bar that names a colour light its lamp in that colour', () => {
    const lit = themeOf('.wr-progress:not(.wr-progress--indeterminate)');
    expect(lit.get('--wr-progress-overflow')).toBe('visible');
    expect(lit.get('--wr-progress-lamp-bg')).toBe(RED);
    for (const tone of ['success', 'warning', 'danger']) {
      expect(themeOf(`.wr-progress.wr-progress--${tone}`).get('--wr-progress-lamp-bg')).toBe(`var(--wr-color-${tone})`);
    }
  });

  it('runs the line round the open tab, and leaves a column of tabs its lamp only', () => {
    const row = themeOf('.wr-tabs:not(.wr-tabs--vertical)');
    expect(row.get('--wr-tabs-cap')).toBe("''");
    expect(row.get('--wr-tabs-cap-border')).toBe(`var(--wr-danneburn-line) solid ${INK}`);
    expect(row.get('--wr-tabs-cap-feet')).toContain('radial-gradient(');
    expect(row.get('--wr-tabs-border')).toBe('transparent');
    expect(row.get('--wr-tabs-strip-bg')).toMatch(/^linear-gradient\(.+ no-repeat local$/);
    // The cap closes the line under the open tab with the page.
    expect(row.get('--wr-tabs-indicator')).toBe(PAGE);
    expect(themeOf('.wr-tabs').has('--wr-tabs-cap')).toBe(false);
    expect(themeOf('.wr-tabs').get('--wr-tabs-indicator')).toBe(INK);
  });

  it('draws a range as one line round its days', () => {
    const calendar = themeOf('.wr-calendar');
    expect(calendar.get('--wr-calendar-range-outline')).toBe("''");
    expect(calendar.get('--wr-calendar-range-outline-border')).toBe(`3px solid ${INK}`);
    expect(calendar.get('--wr-calendar-range-outline-radius')).toBe('var(--wr-border-radius-pill)');
  });

  it('lays a chosen row of a table in a silver capsule', () => {
    const table = themeOf('.wr-table');
    expect(table.get('--wr-table-row-selected')).toBe(SILVER);
    expect(table.get('--wr-table-row-hover')).toBe(SILVER);
    expect(table.get('--wr-table-row-clip')).toBe('inset(0 round 1.5625rem)');
  });

  it('puts the sign of an alert in a ring', () => {
    const alert = themeOf('.wr-alert');
    expect(alert.get('--wr-alert-icon-border')).toBe('4px solid currentcolor');
    expect(alert.get('--wr-alert-icon-radius')).toBe('50%');
  });

  it('draws the first line of a chart with a red lamp on its last point, and keeps the shared stroke', () => {
    const end = themeOf('.wr-line-chart :is(.wr-line-chart__end, .wr-line-chart__end-ring)[data-wr-series="0"]');
    expect(end.get('--wr-line-chart-end-size')).toBe('16px');
    expect(end.get('--wr-line-chart-end-ring-width')).toBe('4px');
    expect(end.get('--wr-line-chart-end-color')).toBe(RED);
    expect(root.has('--wr-chart-stroke')).toBe(false);
    // The rings of a radar are its scale, and they are drawn with the grid.
    expect(root.get('--wr-chart-grid')).toBe('var(--wr-danneburn-hair)');
  });

  it('draws the full line on a closed trigger under the keyboard', () => {
    for (const [selector, rest] of [
      ['.wr-select .wr-select__trigger', '1px'],
      ['.wr-cascader .wr-cascader__trigger', '2px'],
      ['.wr-tree--combobox .wr-tree__trigger', '2px'],
    ]) {
      const trigger = themeOf(selector);
      expect(trigger.get('--wr-focus-ring-width'), selector).toBe('0px');
      expect(trigger.get('--wr-focus-ring-offset'), selector).toBe(rest);
      expect(trigger.get('--wr-focus-ring-halo'), selector).toBe('var(--wr-danneburn-edge-focus)');
    }
  });

  it('burns a lamp before the text of an error', () => {
    const field = themeOf('.wr-form-field');
    expect(field.get('--wr-form-field-error-lamp')).toBe("''");
    expect(field.get('--wr-form-field-error-lamp-size')).toBe('9px');
  });

  it('writes white buttons on the red of a fault', () => {
    const button = themeOf(
      '.wr-alert.wr-alert--danger .wr-btn:not(:is([disabled], :disabled, .wr-btn--aria-disabled):not(.wr-btn--loading), .wr-btn--pressed)'
    );
    expect(button.get('--wr-btn-color')).toBe('var(--wr-danneburn-red-contrast)');
  });

  it('keeps the arrow of a panel past the curve of its corner', () => {
    expect(root.get('--wr-overlay-arrow-inset')).toBe('1.25rem');
    expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-overlay-arrow-inset')).toBe('0.6875rem');
  });

  it('keys a chart with bars, not dots', () => {
    const legend = themeOf('.wr-chart-legend');
    expect(legend.get('--wr-chart-legend-dot-width')).toBe('20px');
    expect(legend.get('--wr-chart-legend-dot-size')).toBe('6px');
  });

  it('fills a checked radio that has an icon, which has no dot to show', () => {
    expect(
      themeOf(
        `.wr-radio.wr-radio--has-icon.wr-radio--checked, ${SCOPE} .wr-radio.wr-radio--has-icon.wr-radio--checked .wr-radio__label:hover .wr-radio__dot`
      ).get('--wr-radio-bg')
    ).toBe(INK);
  });

  it('leaves the line ahead of the current step a hair', () => {
    expect(themeOf('.wr-stepper').get('--wr-stepper-accent')).toBe(INK);
    expect(
      themeOf('.wr-stepper .wr-stepper__header:not(.wr-stepper__header--completed) .wr-stepper__connector').get(
        '--wr-stepper-accent'
      )
    ).toBe('var(--wr-danneburn-hair)');
  });

  it('darkens the hair and the muted text under prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    expect(more).toHaveLength(1);
    const set = declarations(more[0].body);
    expect(set.get('--wr-danneburn-edge')).toBe(INK);
    expect(set.get('--wr-border-strong')).toBe('var(--wr-danneburn-muted)');
    const [pageLight, pageDark] = colours('--wr-danneburn-page');
    for (const name of ['--wr-danneburn-muted', '--wr-danneburn-red-ink', '--wr-color-success-ink']) {
      const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(set.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', pageLight), `${name}, light`).toBeGreaterThanOrEqual(7);
      expect(contrast(pair?.[2] ?? '', pageDark), `${name}, dark`).toBeGreaterThanOrEqual(7);
    }
  });
});
