import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `rodkovsky` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute,
 * and each state it restyles is restated. A field keeps its frame on the
 * control, and a `wr-form-field` only sets the label on that frame as a sign.
 */

/** What tells a field from one that only holds other fields. */
const GROUP = ':has(.wr-form-field), .wr-schema-form__array > *';

/** A button that is off: a loading one keeps its colours. */
const OFF = ':is([disabled], :disabled, .wr-btn--aria-disabled):not(.wr-btn--loading)';

/** A button with a frame: neither a ghost nor a tool of the editor. */
const FRAMED = `.wr-btn:not(.wr-btn--ghost, [ghost]:not([ghost=false]), .wr-editor__tool, ${OFF})`;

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
    '--wr-alert-icon-width',
    'var(--wr-alert-icon-size)',
    '.wr-alert__icon',
    'width',
    'var(--wr-alert-icon-width)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-height',
    'var(--wr-alert-icon-size)',
    '.wr-alert__icon',
    'height',
    'var(--wr-alert-icon-height)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-padding',
    '0',
    ':where(.wr-alert__icon)',
    'padding',
    'var(--wr-alert-icon-padding)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-margin',
    'var(--wr-alert-icon-margin-top) 0 0',
    '.wr-alert__icon',
    'margin',
    'var(--wr-alert-icon-margin)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-icon-bg',
    'transparent',
    ':where(.wr-alert__icon)',
    'background',
    'var(--wr-alert-icon-bg)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-border-width',
    '1px',
    '.wr-alert',
    'border',
    'var(--wr-alert-border-width) solid var(--wr-alert-border)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-title-font-family',
    'var(--wr-alert-font-family)',
    '.wr-alert__title',
    'font-family',
    'var(--wr-alert-title-font-family)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-title-text-transform',
    'inherit',
    ':where(.wr-alert__title)',
    'text-transform',
    'var(--wr-alert-title-text-transform, inherit)',
  ],
  [
    'alert',
    '.wr-alert',
    '--wr-alert-title-letter-spacing',
    'inherit',
    ':where(.wr-alert__title)',
    'letter-spacing',
    'var(--wr-alert-title-letter-spacing, inherit)',
  ],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-border-width',
    '1px',
    '.wr-tag',
    'border',
    'var(--wr-tag-border-width) solid var(--wr-tag-border)',
  ],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-text-transform',
    'inherit',
    ':where(.wr-tag)',
    'text-transform',
    'var(--wr-tag-text-transform, inherit)',
  ],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-letter-spacing',
    'inherit',
    ':where(.wr-tag)',
    'letter-spacing',
    'var(--wr-tag-letter-spacing, inherit)',
  ],
  [
    'badge',
    '.wr-tag',
    '--wr-tag-label-shift',
    '0px',
    '.wr-tag',
    'padding',
    'calc(var(--wr-tag-padding-y) * var(--wr-density-y, 1) + var(--wr-tag-label-shift)) calc(var(--wr-tag-padding-x) * var(--wr-density-x, 1)) calc(var(--wr-tag-padding-y) * var(--wr-density-y, 1) - var(--wr-tag-label-shift))',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-text-transform',
    'inherit',
    ':where(.wr-btn)',
    'text-transform',
    'var(--wr-btn-text-transform, inherit)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-letter-spacing',
    'inherit',
    ':where(.wr-btn)',
    'letter-spacing',
    'var(--wr-btn-letter-spacing, inherit)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-label-shift',
    '0px',
    ':where(.wr-btn__label)',
    'inset-block-start',
    'var(--wr-btn-label-shift)',
  ],
  [
    'button',
    '.wr-btn',
    '--wr-btn-focus-shadow',
    '0 0 0 var(--wr-focus-ring-offset) var(--wr-focus-ring-halo)',
    '.wr-btn:focus-visible',
    'box-shadow',
    'var(--wr-btn-focus-shadow)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-shadow',
    'none',
    '.wr-calendar',
    'box-shadow',
    'var(--wr-calendar-shadow)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-header-bg',
    'transparent',
    '.wr-calendar__header',
    'background',
    'var(--wr-calendar-header-bg)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-header-color',
    'inherit',
    '.wr-calendar__header',
    'color',
    'var(--wr-calendar-header-color, inherit)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-header-padding',
    '0',
    '.wr-calendar__header',
    'padding',
    'var(--wr-calendar-header-padding)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-label-text-transform',
    'none',
    ':where(.wr-calendar__label)',
    'text-transform',
    'var(--wr-calendar-label-text-transform)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-label-letter-spacing',
    'normal',
    ':where(.wr-calendar__label)',
    'letter-spacing',
    'var(--wr-calendar-label-letter-spacing)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-radius',
    'var(--wr-calendar-day-radius)',
    '.wr-calendar__day--today',
    'border-radius',
    'var(--wr-calendar-today-radius)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-selected-shadow',
    'none',
    '.wr-calendar__day--selected',
    'box-shadow',
    'var(--wr-calendar-selected-shadow)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-bg',
    'color-mix(in srgb, var(--wr-calendar-accent) 12%, transparent)',
    '.wr-calendar__day--in-range',
    'background',
    'var(--wr-calendar-range-bg)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-range-preview-bg',
    'color-mix(in srgb, var(--wr-calendar-accent) 6%, transparent)',
    '.wr-calendar__day--range-preview',
    'background',
    'var(--wr-calendar-range-preview-bg)',
  ],
  [
    'charts/bar-chart',
    '.wr-bar-chart',
    '--wr-bar-chart-bar-mask',
    'none',
    '.wr-bar-chart__bar',
    'mask',
    'var(--wr-bar-chart-bar-mask)',
  ],
  [
    'charts/bar-chart',
    '.wr-bar-chart__value',
    '--wr-bar-chart-value-font-family',
    'inherit',
    ':where(.wr-bar-chart__value)',
    'font-family',
    'var(--wr-bar-chart-value-font-family, inherit)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart',
    '--wr-line-chart-line-join',
    'round',
    '.wr-line-chart__line',
    'stroke-linejoin',
    'var(--wr-line-chart-line-join)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart',
    '--wr-line-chart-line-cap',
    'round',
    '.wr-line-chart__line:where(:not([data-wr-lone]))',
    'stroke-linecap',
    'var(--wr-line-chart-line-cap)',
  ],
  [
    'dialog',
    '.wr-dialog-panel',
    '--wr-dialog-title-bg',
    'transparent',
    ':where(.wr-dialog__title)',
    'background',
    'var(--wr-dialog-title-bg)',
  ],
  [
    'dialog',
    '.wr-dialog-panel',
    '--wr-dialog-title-padding',
    'var(--wr-dialog-padding-y) var(--wr-dialog-padding-x)',
    '.wr-dialog__title',
    'padding',
    'var(--wr-dialog-title-padding)',
  ],
  [
    'dialog',
    '.wr-dialog-panel',
    '--wr-dialog-title-font-family',
    'inherit',
    ':where(.wr-dialog__title)',
    'font-family',
    'var(--wr-dialog-title-font-family, inherit)',
  ],
  [
    'dialog',
    '.wr-dialog-panel',
    '--wr-dialog-title-text-transform',
    'inherit',
    ':where(.wr-dialog__title)',
    'text-transform',
    'var(--wr-dialog-title-text-transform, inherit)',
  ],
  [
    'dialog',
    '.wr-dialog-panel',
    '--wr-dialog-title-letter-spacing',
    'inherit',
    ':where(.wr-dialog__title)',
    'letter-spacing',
    'var(--wr-dialog-title-letter-spacing, inherit)',
  ],
  [
    'dropdown',
    '.wr-dropdown-item',
    '--wr-dropdown-item-text-transform',
    'inherit',
    ':where(.wr-dropdown-item)',
    'text-transform',
    'var(--wr-dropdown-item-text-transform, inherit)',
  ],
  [
    'dropdown',
    '.wr-dropdown-item',
    '--wr-dropdown-item-letter-spacing',
    'inherit',
    ':where(.wr-dropdown-item)',
    'letter-spacing',
    'var(--wr-dropdown-item-letter-spacing, inherit)',
  ],
  [
    'dropdown',
    '.wr-dropdown-item',
    '--wr-dropdown-item-label-shift',
    '0px',
    ':where(.wr-dropdown-item__label)',
    'inset-block-start',
    'var(--wr-dropdown-item-label-shift)',
  ],
  [
    'dropdown',
    '.wr-dropdown-divider',
    '--wr-dropdown-divider-height',
    '1px',
    '.wr-dropdown-divider',
    'height',
    'var(--wr-dropdown-divider-height)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-label-bg',
    'transparent',
    ':where(.wr-form-field__label)',
    'background',
    'var(--wr-form-field-label-bg)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-label-padding',
    '0',
    ':where(.wr-form-field__label)',
    'padding',
    'var(--wr-form-field-label-padding)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-label-font-family',
    'inherit',
    ':where(.wr-form-field__label)',
    'font-family',
    'var(--wr-form-field-label-font-family, inherit)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-label-text-transform',
    'inherit',
    ':where(.wr-form-field__label)',
    'text-transform',
    'var(--wr-form-field-label-text-transform, inherit)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-label-letter-spacing',
    'inherit',
    ':where(.wr-form-field__label)',
    'letter-spacing',
    'var(--wr-form-field-label-letter-spacing, inherit)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-padding',
    '0',
    ':where(.wr-form-field__control)',
    'padding',
    'var(--wr-form-field-control-padding)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-bg',
    'transparent',
    ':where(.wr-form-field__control)',
    'background',
    'var(--wr-form-field-control-bg)',
  ],
  [
    'progress',
    '.wr-progress',
    '--wr-progress-padding',
    '0',
    ':where(.wr-progress)',
    'padding',
    'var(--wr-progress-padding)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-text-transform',
    'none',
    ':where(.wr-segmented__option)',
    'text-transform',
    'var(--wr-segmented-text-transform)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-letter-spacing',
    'normal',
    ':where(.wr-segmented__option)',
    'letter-spacing',
    'var(--wr-segmented-letter-spacing)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-label-shift',
    '0px',
    ':where(.wr-segmented__label)',
    'inset-block-start',
    'var(--wr-segmented-label-shift)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-bg',
    'transparent',
    ':where(.wr-sidebar)',
    'background',
    'var(--wr-sidebar-bg)',
  ],
  [
    'sidebar',
    '.wr-sidebar',
    '--wr-sidebar-shadow',
    'none',
    ':where(.wr-sidebar)',
    'box-shadow',
    'var(--wr-sidebar-shadow)',
  ],
  [
    'statistic',
    '.wr-statistic',
    '--wr-statistic-value-font-family',
    'inherit',
    ':where(.wr-statistic__value)',
    'font-family',
    'var(--wr-statistic-value-font-family, inherit)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-head-font-family',
    'inherit',
    ':where(.wr-table__th)',
    'font-family',
    'var(--wr-table-head-font-family, inherit)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-border-width',
    '1px',
    '.wr-table__th, .wr-table__td',
    'border-bottom',
    'var(--wr-table-row-border-width) var(--wr-table-row-border-style) var(--wr-table-border)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-row-selected-shadow',
    'none',
    ':where(.wr-table__tr--selected) > :where(:first-child)',
    'box-shadow',
    'var(--wr-table-row-selected-shadow)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-active-bg',
    'transparent',
    '.wr-tabs__tab--active',
    'background',
    'var(--wr-tabs-active-bg)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-hover-bg',
    'transparent',
    '.wr-tabs__tab:hover:not(.wr-tabs__tab--active):not(.wr-tabs__tab--disabled):not(:disabled)',
    'background',
    'var(--wr-tabs-hover-bg)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-text-transform',
    'inherit',
    ':where(.wr-tabs__tab)',
    'text-transform',
    'var(--wr-tabs-text-transform, inherit)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-letter-spacing',
    'inherit',
    ':where(.wr-tabs__tab)',
    'letter-spacing',
    'var(--wr-tabs-letter-spacing, inherit)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-label-shift',
    '0px',
    ':where(.wr-tabs__tab-label)',
    'inset-block-start',
    'var(--wr-tabs-label-shift)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-tab-font-family',
    'inherit',
    '.wr-tabs__tab',
    'font-family',
    'var(--wr-tabs-tab-font-family, inherit)',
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

describe('rodkovsky hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it('lists every hook the theme was given', () => {
    expect(HOOKS).toHaveLength(63);
    expect(new Set(HOOKS.map(([, , hook]) => hook)).size).toBe(63);
  });

  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, _hook, _value, reader, property, read) => {
    expect(declared(entry, reader).get(property)).toBe(read);
  });

  it('gives a native button the case and the spacing a user agent takes from it', () => {
    for (const [entry, reader, name] of [
      ['button', ':where(button.wr-btn)', 'btn'],
      ['tabs', ':where(button.wr-tabs__tab)', 'tabs'],
    ]) {
      const read = declared(entry, reader);
      expect(read.get('text-transform')).toBe(`var(--wr-${name}-text-transform, none)`);
      expect(read.get('letter-spacing')).toBe(`var(--wr-${name}-letter-spacing, normal)`);
    }
  });

  it('reads at zero specificity what an app may set with an element rule', () => {
    for (const [entry, reader] of [
      ['form', ':where(.wr-form-field__label)'],
      ['form', ':where(.wr-form-field__control)'],
      ['dialog', ':where(.wr-dialog__title)'],
      ['progress', ':where(.wr-progress)'],
      ['sidebar', ':where(.wr-sidebar)'],
    ]) {
      expect(declared(entry, reader).size, reader).toBeGreaterThan(0);
    }
  });

  it('moves the label of a tag by its padding, so the tag keeps its height', () => {
    const padding = declared('badge', '.wr-tag').get('padding') ?? '';
    expect(padding).toContain('+ var(--wr-tag-label-shift)');
    expect(padding).toContain('- var(--wr-tag-label-shift)');
  });
});

describe('rodkovsky theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('rodkovsky');

  /** What the theme sets wherever `selector` is one of a rule's selectors. */
  const themeAt = (selector: string): Map<string, string> => {
    const map = new Map<string, string>();
    for (const rule of themed) {
      if (rule.media || !selectors(rule.selector).includes(`${SCOPE} ${selector}`)) continue;
      for (const [property, value] of declarations(rule.body)) map.set(property, value);
    }
    return map;
  };

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(value);
    if (pair) return [pair[1], pair[2]];
    expect(value, name).toMatch(/^#[0-9a-f]{6}$/);
    return [value, value];
  };

  const INK = 'var(--wr-rodkovsky-ink)';
  const SHEET = 'var(--wr-rodkovsky-sheet)';
  const BLUE = 'var(--wr-rodkovsky-blue)';
  const TINT = 'var(--wr-rodkovsky-tint)';
  const DOUBLE = `inset 0 0 0 3px ${SHEET}, inset 0 0 0 4px ${INK}`;

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/rodkovsky']).toEqual({ sass: './themes/rodkovsky/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-rodkovsky', '1']]);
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
    expect(root.get('--wr-rodkovsky-paper')).toBe('light-dark(#f0e4cc, #0f1a30)');
    expect(root.get('--wr-rodkovsky-sheet')).toBe('light-dark(#fbf4e4, #17253f)');
    expect(root.get('--wr-rodkovsky-ink')).toBe('light-dark(#15130f, #f5ead4)');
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
        if (property.startsWith('--wr-rodkovsky-')) known.add(property);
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

  it('ships no font', () => {
    expect(root.get('--wr-rodkovsky-cap')).toBe(
      "'DIN Condensed', 'Bahnschrift Condensed', 'Roboto Condensed', 'Arial Narrow', sans-serif"
    );
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/rodkovsky';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('keeps the optical lift of the capitals in one variable', () => {
    expect(root.get('--wr-rodkovsky-lift')).toBe('1');
    let shifts = 0;
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (property === '--wr-rodkovsky-lift') expect(rule.selector).toBe(SCOPE);
        if (property.endsWith('-label-shift')) {
          shifts++;
          expect(value, `${rule.selector} ${property}`).toMatch(/^calc\([\d.]+px \* var\(--wr-rodkovsky-lift\)\)$/);
        }
      }
    }
    expect(shifts).toBeGreaterThanOrEqual(5);
    // The sign of a field moves its text by its padding, by the same variable.
    expect(themeOf('.wr-form-field').get('--wr-form-field-label-padding')).toContain('var(--wr-rodkovsky-lift)');
    expect(themeOf('.wr-tabs').get('--wr-tabs-label-shift')).toBe('calc(2.5px * var(--wr-rodkovsky-lift))');
  });

  it('has no radius and no shadow: what floats is framed', () => {
    for (const [name, value] of root) {
      if (name.startsWith('--wr-border-radius-') || name.startsWith('--wr-control-radius-'))
        expect(value, name).toBe('0px');
    }
    // A bare 0 is no length inside `min()` or `calc()`, where components read it.
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (property.includes('radius')) expect(value, property).not.toBe('0');
      }
    }
    expect(root.get('--wr-shadow-sm')).toBe('none');
    expect(root.get('--wr-shadow-overlay')).toBe(`0 0 0 2px ${INK}`);
    expect(root.get('--wr-shadow-modal')).toBe(`0 0 0 4px ${INK}, 0 0 0 8px ${SHEET}, 0 0 0 10px ${INK}`);
  });

  it('makes the primary blue and keeps the red of the main button private', () => {
    expect(root.get('--wr-color-primary')).toBe(BLUE);
    expect(root.get('--wr-focus-ring-color')).toBe(BLUE);
    expect(root.get('--wr-rodkovsky-red')).toBe('#c8201a');
    const main = `.wr-btn:is(.wr-btn--primary, [color=primary]):not(.wr-btn--ghost, [ghost]:not([ghost=false]), .wr-editor__tool, .wr-btn--outlined, [outlined]:not([outlined=false]), ${OFF})`;
    expect(themeOf(main).get('--wr-btn-bg')).toBe('var(--wr-rodkovsky-red)');
    expect(themeOf(main).get('--wr-btn-color')).toBe('var(--wr-rodkovsky-cream)');
    expect(themeOf(main).get('--wr-btn-shadow')).toBe('inset 0 0 0 1px var(--wr-rodkovsky-cream)');
    expect(themeOf('.wr-checkbox:is(.wr-checkbox--checked, .wr-checkbox--indeterminate)').get('--wr-checkbox-bg')).toBe(
      BLUE
    );
    expect(themeOf('.wr-switch.wr-switch--checked').get('--wr-switch-bg')).toBe(BLUE);
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-rodkovsky-ink', '--wr-rodkovsky-paper'],
      ['--wr-rodkovsky-ink', '--wr-rodkovsky-sheet'],
      ['--wr-rodkovsky-ink', '--wr-rodkovsky-tint'],
      ['--wr-rodkovsky-sheet', '--wr-rodkovsky-ink'],
      ['--wr-rodkovsky-muted', '--wr-rodkovsky-paper'],
      ['--wr-rodkovsky-muted', '--wr-rodkovsky-sheet'],
      ['--wr-rodkovsky-red-ink', '--wr-rodkovsky-sheet'],
      ['--wr-rodkovsky-red-ink', '--wr-rodkovsky-paper'],
      ['--wr-rodkovsky-cream', '--wr-rodkovsky-red'],
      ['--wr-rodkovsky-red-big-contrast', '--wr-rodkovsky-red-big'],
      ['--wr-rodkovsky-blue-contrast', '--wr-rodkovsky-blue'],
      ['--wr-rodkovsky-blue', '--wr-rodkovsky-sheet'],
      ['--wr-rodkovsky-blue', '--wr-rodkovsky-paper'],
      ['--wr-rodkovsky-coal', '--wr-rodkovsky-ochre'],
      ['--wr-rodkovsky-on-ink', '--wr-rodkovsky-ink'],
      ['--wr-color-success-contrast', '--wr-color-success'],
      ['--wr-color-warning-contrast', '--wr-color-warning'],
      ['--wr-color-success-ink', '--wr-rodkovsky-sheet'],
      ['--wr-color-warning-ink', '--wr-rodkovsky-sheet'],
      ['--wr-color-primary-contrast', '--wr-color-primary-dark'],
      ['--wr-color-primary-contrast', '--wr-color-primary-darker'],
      ['--wr-color-on-surface-soft', '--wr-rodkovsky-sheet'],
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps every frame and mark at 3 to 1 on the sheet, light and dark', () => {
    const [sheetLight, sheetDark] = colours('--wr-rodkovsky-sheet');
    for (const mark of ['--wr-rodkovsky-ink', '--wr-rodkovsky-blue', '--wr-rodkovsky-red-big', '--wr-border-strong']) {
      const [light, dark] = colours(mark);
      expect(contrast(light, sheetLight), `${mark}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, sheetDark), `${mark}, dark`).toBeGreaterThanOrEqual(3);
    }
  });

  it('gives a button a double frame at rest, a negative under the pointer and ochre when pressed', () => {
    expect(themeOf('.wr-btn').get('--wr-btn-border-width')).toBe('3px');
    expect(themeOf(FRAMED).get('--wr-btn-shadow')).toBe(DOUBLE);
    expect(themeOf(FRAMED).get('--wr-btn-bg')).toBe(SHEET);
    expect(themeOf(`${FRAMED}:hover`).get('--wr-btn-bg')).toBe(INK);
    expect(themeOf(`${FRAMED}:hover`).get('--wr-btn-color')).toBe(SHEET);
    expect(themeOf(`${FRAMED}:active`).get('--wr-btn-bg')).toBe('var(--wr-rodkovsky-ochre)');
    expect(themeOf(`${FRAMED}:active`).get('--wr-btn-color')).toBe('var(--wr-rodkovsky-coal)');
  });

  it('hatches a disabled button at full opacity, and leaves a loading one its colours', () => {
    const off = themeOf(`.wr-btn:is(${OFF})`);
    expect(off.get('--wr-disabled-opacity')).toBe('1');
    expect(off.get('--wr-btn-bg')).toBe('var(--wr-rodkovsky-hatch)');
    expect(off.get('--wr-btn-color')).toBe('var(--wr-rodkovsky-muted)');
    expect(off.get('--wr-btn-shadow')).toBe('none');
    expect(OFF).toContain(':not(.wr-btn--loading)');
  });

  it('frames a field on the control itself, in 3px, and doubles the frame in focus', () => {
    expect(root.get('--wr-rodkovsky-field-frame')).toBe(`inset 0 0 0 2px ${INK}`);
    expect(root.get('--wr-rodkovsky-field-frame-focus')).toBe(
      `inset 0 0 0 2px ${BLUE}, inset 0 0 0 5px ${SHEET}, inset 0 0 0 6px ${BLUE}`
    );
    expect(themeOf('.wr-input').get('--wr-input-border')).toBe('var(--wr-rodkovsky-edge)');
    expect(themeOf('.wr-input').get('--wr-input-shadow')).toBe('var(--wr-rodkovsky-field-frame)');
    expect(themeOf('.wr-input:focus').get('--wr-input-shadow')).toBe('var(--wr-rodkovsky-field-frame-focus)');
    expect(themeOf('.wr-select').get('--wr-select-focus-shadow')).toBe('var(--wr-rodkovsky-field-frame-focus)');
    // The cell of the field itself draws nothing: no border and no fill of its own.
    const field = themeOf('.wr-form-field');
    for (const name of field.keys()) expect(name).not.toMatch(/^--wr-form-field-(border|bg|shadow|padding)/);
  });

  it('draws a disabled field unlike an enabled one, and leaves it out of the hover', () => {
    expect(root.get('--wr-rodkovsky-field-off')).not.toBe(root.get('--wr-rodkovsky-field'));
    expect(themeOf('.wr-input:disabled').get('--wr-input-bg')).toBe('var(--wr-rodkovsky-field-off)');
    expect(themeOf('.wr-input:disabled').get('--wr-input-shadow')).toBe('inset 0 0 0 2px var(--wr-rodkovsky-edge-off)');
    expect(themeOf('.wr-input:hover:not(:focus, :disabled, [readonly])').get('--wr-input-bg')).toBe(
      'var(--wr-rodkovsky-field-hover)'
    );
    expect(root.get('--wr-rodkovsky-field-hover')).toBe(TINT);
  });

  it('leaves a read-only field a line under it, blue in focus', () => {
    expect(themeOf('.wr-input[readonly]').get('--wr-input-shadow')).toBe('var(--wr-rodkovsky-field-line)');
    expect(themeOf('.wr-input[readonly]').get('--wr-input-border')).toBe('transparent');
    expect(themeOf('.wr-input[readonly]:focus').get('--wr-input-shadow')).toBe('var(--wr-rodkovsky-field-line-focus)');
  });

  it('sets the label on the frame as a sign, in the colour of the state', () => {
    const field = themeOf('.wr-form-field');
    expect(field.get('--wr-form-field-label-bg')).toBe('var(--wr-rodkovsky-sign)');
    expect(field.get('--wr-form-field-label-color')).toBe('var(--wr-rodkovsky-sign-color)');
    expect(field.get('--wr-form-field-label-font-family')).toBe('var(--wr-rodkovsky-cap)');
    expect(field.get('--wr-form-field-label-text-transform')).toBe('uppercase');
    expect(themeAt('.wr-form-field:focus-within').get('--wr-form-field-label-bg')).toBe(
      'var(--wr-rodkovsky-sign-focus)'
    );
  });

  it('keeps an invalid field red under the pointer and in focus, with its sign beside the control', () => {
    const INVALID = `.wr-form-field.wr-form-field--invalid:not(${GROUP})`;
    for (const state of ['', ':hover', ':focus-within']) {
      const invalid = themeAt(`${INVALID}${state}`);
      expect(invalid.get('--wr-rodkovsky-edge'), state).toBe('var(--wr-rodkovsky-red-big)');
      expect(invalid.get('--wr-rodkovsky-edge-focus'), state).toBe('var(--wr-rodkovsky-red-big)');
      expect(invalid.get('--wr-rodkovsky-field-frame'), state).toBe('inset 0 0 0 2px var(--wr-rodkovsky-red-big)');
    }
    const BANG = `${INVALID}:has(> .wr-form-field__control > :is(.wr-input, .wr-select, .wr-cascader, .wr-tree--combobox))`;
    expect(themeOf(BANG).get('--wr-form-field-control-padding')).toBe('0 40px 0 0');
    expect(themeOf(`${BANG}:dir(rtl)`).get('--wr-form-field-control-padding')).toBe('0 0 0 40px');
  });

  it('gives a field that holds other fields no sign and no state colour', () => {
    const GROUPED = `.wr-form-field:is(${GROUP})`;
    for (const state of ['', ':hover', ':focus-within']) {
      const group = themeAt(`${GROUPED}${state}`);
      expect(group.get('--wr-form-field-label-bg'), state).toBe('transparent');
      expect(group.get('--wr-form-field-label-color'), state).toBe(INK);
      expect(group.get('--wr-form-field-label-padding'), state).toBe('0');
    }
    // The red of an invalid field leaves a group out.
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) {
        if (part.startsWith(`${SCOPE} .wr-form-field.wr-form-field--invalid`)) expect(part).toContain(`:not(${GROUP})`);
      }
    }
  });

  it('sets a chosen row light on ink, under the pointer too', () => {
    expect(themeOf('.wr-list').get('--wr-list-selected-bg')).toBe(INK);
    expect(themeOf('.wr-list').get('--wr-list-selected-color')).toBe(SHEET);
    expect(themeOf('.wr-list').get('--wr-list-hover-bg')).toBe(TINT);
    expect(themeOf('.wr-list__item--selected').get('--wr-list-hover-bg')).toBe(INK);
    expect(themeOf('.wr-list__item--selected').get('--wr-list-active-bg')).toBe(INK);
  });

  it('opens a tab as an ink plate on a 6px line, and keeps it ink under the pointer', () => {
    const tabs = themeOf('.wr-tabs');
    expect(tabs.get('--wr-tabs-border-width')).toBe('6px');
    expect(tabs.get('--wr-tabs-active-bg')).toBe(INK);
    expect(tabs.get('--wr-tabs-color-active')).toBe(SHEET);
    // The line under the tabs is the border of each, and the tint stops above it.
    expect(tabs.get('--wr-tabs-hover-bg')).toBe(`linear-gradient(${TINT}, ${TINT}) padding-box`);
    expect(tabs.get('--wr-tabs-tab-font-family')).toBe('var(--wr-rodkovsky-cap)');
    const open = themeOf('.wr-tabs .wr-tabs__tab--active');
    expect(open.get('--wr-tabs-hover-bg')).toBe(INK);
    expect(open.get('--wr-tabs-color-hover')).toBe(SHEET);
  });

  it('builds a bar out of bricks, along the bar, and leaves a stack solid', () => {
    const chart = themeOf('.wr-bar-chart');
    expect(chart.get('--wr-bar-chart-bar-mask')).toBe(
      'repeating-linear-gradient(to bottom, #000 0 7px, transparent 7px 10px)'
    );
    expect(chart.get('--wr-chart-1')).toBe(INK);
    expect(chart.get('--wr-chart-2')).toBe(BLUE);
    expect(themeOf('.wr-bar-chart.wr-bar-chart--horizontal').get('--wr-bar-chart-bar-mask')).toBe(
      'repeating-linear-gradient(to left, #000 0 7px, transparent 7px 10px)'
    );
    expect(themeOf('.wr-bar-chart.wr-bar-chart--horizontal:dir(rtl)').get('--wr-bar-chart-bar-mask')).toBe(
      'repeating-linear-gradient(to right, #000 0 7px, transparent 7px 10px)'
    );
    expect(themeAt('.wr-bar-chart.wr-bar-chart--stacked').get('--wr-bar-chart-bar-mask')).toBe('none');
    expect(root.get('--wr-chart-zero-width')).toBe('5px');
    expect(root.get('--wr-chart-grid')).toBe('transparent');
  });

  it('draws the first line of a chart thick and mitred, with no points', () => {
    // The shared stroke is the outline of a box plot and of a radar too.
    expect(root.get('--wr-chart-stroke')).toBe('3px');
    const line = themeOf('.wr-line-chart');
    expect(line.get('--wr-line-chart-line-width')).toBe('9px');
    expect(line.get('--wr-line-chart-line-join')).toBe('miter');
    expect(line.get('--wr-line-chart-line-cap')).toBe('butt');
    expect(line.get('--wr-line-chart-dot-size')).toBe('0px');
  });

  it('keeps the icon of a confirm dialog and of a toast readable on their ink plate', () => {
    const panel = themeOf('.wr-dialog-panel');
    // A length: the component centres the icon by it.
    expect(panel.get('--wr-dialog-title-line-height')).toMatch(/rem$/);
    const [plateLight, plateDark] = colours('--wr-rodkovsky-ink');
    for (const kind of ['info', 'success', 'warning', 'danger']) {
      const name = `--wr-rodkovsky-${kind}-on-ink`;
      const [light, dark] = colours(name);
      expect(contrast(light, plateLight), `${kind}, light`).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, plateDark), `${kind}, dark`).toBeGreaterThanOrEqual(3);
      expect(panel.get(`--wr-dialog-intent-${kind}`)).toBe(`var(${name})`);
      if (kind === 'info') continue;
      expect(themeOf(`.wr-toast.wr-toast--${kind}`).get('--wr-toast-accent')).toBe(`var(${name})`);
    }
  });

  it('turns the focus ring light on the ink header of a calendar', () => {
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent')).toBe(INK);
    expect(themeOf('.wr-calendar .wr-calendar__header').get('--wr-calendar-accent')).toBe(SHEET);
  });

  it('fills a checked radio that has an icon, which has no dot to show', () => {
    const checked = themeAt('.wr-radio.wr-radio--has-icon.wr-radio--checked');
    expect(checked.get('--wr-radio-bg')).toBe(BLUE);
    const off = themeAt('.wr-radio.wr-radio--has-icon.wr-radio--checked.wr-radio--disabled');
    expect(off.get('--wr-radio-bg')).toBe('var(--wr-rodkovsky-muted)');
    expect(off.get('--wr-radio-icon-color')).toBe(SHEET);
  });

  it('hatches the line ahead of the current step', () => {
    expect(themeOf('.wr-stepper').get('--wr-stepper-connector')).toBe('var(--wr-rodkovsky-hatch)');
    expect(
      themeOf('.wr-stepper .wr-stepper__header:not(.wr-stepper__header--completed) .wr-stepper__connector').get(
        '--wr-stepper-accent'
      )
    ).toBe('var(--wr-rodkovsky-hatch)');
  });

  it('keeps the rings of a radar, which are its scale', () => {
    expect(themeOf('.wr-radar-chart').get('--wr-radar-chart-grid-color')).toBe('var(--wr-rodkovsky-rule)');
  });

  it('stripes a progress bar in every colour, since each bar names one', () => {
    for (const colour of ['primary', 'info', 'success', 'warning', 'danger']) {
      const bar = themeOf(`.wr-progress.wr-progress--${colour}`).get('--wr-progress-bar') ?? '';
      expect(bar, colour).toMatch(/^repeating-linear-gradient\(135deg, /);
    }
    expect(themeOf('.wr-progress').get('--wr-progress-padding')).toBe('5px');
  });

  it('keeps a chosen day square where today is round', () => {
    expect(themeOf('.wr-calendar .wr-calendar__day--selected').get('--wr-calendar-today-radius')).toBe('0px');
    expect(themeOf('.wr-calendar').get('--wr-calendar-today-radius')).toBe('50%');
  });

  it('keeps the ink plate of a table to its head', () => {
    expect(themeOf('.wr-table').get('--wr-table-head-bg')).toBe(INK);
    expect(themeOf('.wr-table').get('--wr-table-head-color')).toBe(SHEET);
    // The summary row, the pager and the toolbar take the fill of the head and keep dark text.
    expect(
      themeOf('.wr-table :is(.wr-table__foot-cell, .wr-table__pager, .wr-table__toolbar)').get('--wr-table-head-bg')
    ).toBe('var(--wr-rodkovsky-paper)');
    // A card of a responsive table prints the names of the columns on the sheet.
    expect(themeOf('.wr-table--responsive .wr-table__td').get('--wr-table-head-color')).toBe(INK);
  });

  it('sets today in ink on the tint of a range', () => {
    expect(themeOf('.wr-calendar').get('--wr-calendar-today-color')).toBe('var(--wr-rodkovsky-red-ink)');
    expect(themeOf('.wr-calendar').get('--wr-calendar-range-bg')).toBe(TINT);
    expect(
      themeOf('.wr-calendar :is(.wr-calendar__day--in-range, .wr-calendar__day--range-preview)').get(
        '--wr-calendar-today-color'
      )
    ).toBe(INK);
  });

  it('turns the hairline into the muted text under prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media);
    expect(more).toHaveLength(1);
    const set = declarations(more[0].body);
    expect(more[0].selector).toBe(SCOPE);
    expect(set.get('--wr-rodkovsky-rule')).toBe('var(--wr-rodkovsky-muted)');
    expect(set.get('--wr-border-strong')).toBe('var(--wr-rodkovsky-muted)');
    const [sheetLight, sheetDark] = colours('--wr-rodkovsky-sheet');
    for (const name of ['--wr-rodkovsky-muted', '--wr-rodkovsky-red-ink', '--wr-color-success-ink']) {
      const pair = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/.exec(set.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', sheetLight), `${name}, light`).toBeGreaterThanOrEqual(7);
      expect(contrast(pair?.[2] ?? '', sheetDark), `${name}, dark`).toBeGreaterThanOrEqual(7);
    }
  });
});
