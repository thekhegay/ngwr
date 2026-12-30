import { readdirSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, declared, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `brockinger` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute,
 * and each state it restyles is restated, so a disabled field never keeps the
 * look of an enabled one and an invalid one stays red under the pointer.
 */

const CHOICE = ':where(.wr-form) > :where(.wr-checkbox, .wr-checkbox-group, .wr-radio-group, .wr-switch)';

/** What tells a cell from a field that only holds other fields. */
const NOT_GROUP = ':has(.wr-form-field), .wr-schema-form__array > *';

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
    'button',
    '.wr-btn',
    '--wr-btn-border-width',
    '1px',
    '.wr-btn',
    '--_border-extra',
    'calc(var(--wr-btn-border-width) - 1px)',
  ],
  ['button', '.wr-btn', '--wr-btn-align', 'center', '.wr-btn', 'align-items', 'var(--wr-btn-align)'],
  ['button', '.wr-btn', '--wr-btn-justify', 'center', '.wr-btn', 'justify-content', 'var(--wr-btn-justify)'],
  ['button', '.wr-btn', '--wr-btn-min-height', 'auto', ':where(.wr-btn)', 'min-height', 'var(--wr-btn-min-height)'],
  [
    'back-top',
    '.wr-back-top__button',
    '--wr-back-top-radius',
    '50%',
    '.wr-back-top__button',
    'border-radius',
    'var(--wr-back-top-radius)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-border-width',
    '1px',
    '.wr-calendar',
    'border',
    'var(--wr-calendar-border-width) solid var(--wr-calendar-border)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-weekdays-border',
    'none',
    '.wr-calendar__weekdays',
    'border-bottom',
    'var(--wr-calendar-weekdays-border)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-shadow',
    'inset 0 0 0 1px var(--wr-calendar-accent)',
    '.wr-calendar__day--today:not(.wr-calendar__day--selected)',
    'box-shadow',
    'var(--wr-calendar-today-shadow)',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-color',
    'var(--wr-calendar-accent-ink)',
    '.wr-calendar__day--today:not(.wr-calendar__day--selected)',
    'color',
    'var(--wr-calendar-today-color)',
  ],
  [
    'carousel',
    '.wr-carousel__nav',
    '--wr-carousel-nav-radius',
    '50%',
    '.wr-carousel__nav',
    'border-radius',
    'var(--wr-carousel-nav-radius)',
  ],
  [
    'carousel',
    '.wr-carousel__toggle',
    '--wr-carousel-toggle-radius',
    '50%',
    '.wr-carousel__toggle',
    'border-radius',
    'var(--wr-carousel-toggle-radius)',
  ],
  [
    'carousel',
    '.wr-carousel__dot',
    '--wr-carousel-dot-radius',
    '50%',
    '.wr-carousel__dot',
    'border-radius',
    'var(--wr-carousel-dot-radius)',
  ],
  [
    'cascader',
    '.wr-cascader',
    '--wr-cascader-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-cascader--open .wr-cascader__trigger',
    'box-shadow',
    'var(--wr-cascader-focus-shadow)',
  ],
  [
    'checkbox',
    '.wr-checkbox',
    '--wr-checkbox-border-width',
    '1px',
    '.wr-checkbox__box',
    'border',
    'var(--wr-checkbox-border-width) solid var(--wr-checkbox-border)',
  ],
  [
    'color-picker',
    '.wr-color-picker',
    '--wr-color-picker-slider-radius',
    'var(--wr-color-picker-slider-height)',
    '.wr-color-picker__slider',
    'border-radius',
    'var(--wr-color-picker-slider-radius)',
  ],
  [
    'color-picker',
    '.wr-color-picker__thumb',
    '--wr-color-picker-thumb-radius',
    '50%',
    '.wr-color-picker__thumb',
    'border-radius',
    'var(--wr-color-picker-thumb-radius)',
  ],
  [
    'color-picker',
    '.wr-color-picker__field',
    '--wr-color-picker-field-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-color-picker__field input:focus',
    'box-shadow',
    'var(--wr-color-picker-field-focus-shadow)',
  ],
  [
    'textarea',
    '.wr-textarea',
    '--wr-textarea-font-weight',
    'inherit',
    '.wr-textarea__native',
    'font-weight',
    'var(--wr-textarea-font-weight, inherit)',
  ],
  [
    'compare',
    '.wr-compare__handle',
    '--wr-compare-handle-radius',
    '50%',
    '.wr-compare__handle',
    'border-radius',
    'var(--wr-compare-handle-radius)',
  ],
  [
    'input',
    '.wr-input',
    '--wr-input-font-weight',
    'normal',
    ':where(.wr-input)',
    'font-weight',
    'var(--wr-input-font-weight)',
  ],
  [
    'input',
    '.wr-input-group',
    '--wr-input-group-toggle-hover-bg',
    'transparent',
    '.wr-input-group__toggle:hover:not(:disabled)',
    'background',
    'var(--wr-input-group-toggle-hover-bg)',
  ],
  [
    'input',
    '.wr-input-group',
    '--wr-input-group-toggle-padding-x',
    'var(--wr-input-group-padding-x)',
    '.wr-input-group__toggle',
    'padding',
    '0 var(--wr-input-group-toggle-padding-x)',
  ],
  [
    'date-picker',
    '.wr-time-picker',
    '--wr-time-picker-cell-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-time-picker__input:focus',
    'box-shadow',
    'var(--wr-time-picker-cell-focus-shadow)',
  ],
  [
    'editor',
    '.wr-editor',
    '--wr-editor-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-editor-ring)',
    '.wr-editor',
    'box-shadow',
    'var(--wr-editor-shadow)',
  ],
  ['form', '.wr-form', '--wr-form-padding', '0', ':where(.wr-form)', 'padding', 'var(--wr-form-padding)'],
  ['form', '.wr-form', '--wr-form-choice-padding', '0', CHOICE, 'padding', 'var(--wr-form-choice-padding)'],
  ['form', '.wr-form', '--wr-form-choice-bg', 'transparent', CHOICE, 'background', 'var(--wr-form-choice-bg)'],
  ['form', '.wr-form', '--wr-form-choice-shadow', 'none', CHOICE, 'box-shadow', 'var(--wr-form-choice-shadow)'],
  [
    'avatar',
    '.wr-avatar',
    '--wr-avatar-content-weight',
    'inherit',
    ':where(.wr-avatar)',
    'font-weight',
    'var(--wr-avatar-content-weight, inherit)',
  ],
  [
    'avatar',
    '.wr-avatar',
    '--wr-avatar-squircle-radius',
    '18%',
    '.wr-avatar--squircle',
    'border-radius',
    'var(--wr-corners, var(--wr-avatar-squircle-radius))',
  ],
  [
    'calendar',
    '.wr-calendar',
    '--wr-calendar-today-button-font-size',
    'var(--wr-calendar-label-font-size)',
    '.wr-calendar__today',
    'font-size',
    'var(--wr-calendar-today-button-font-size)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-flow',
    'column',
    '.wr-form-field',
    'flex-flow',
    'var(--wr-form-field-flow)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-justify',
    'normal',
    '.wr-form-field',
    'justify-content',
    'var(--wr-form-field-justify)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-align',
    'normal',
    '.wr-form-field',
    'align-content',
    'var(--wr-form-field-align)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-padding',
    '0',
    ':where(.wr-form-field)',
    'padding',
    'var(--wr-form-field-padding)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-bg',
    'transparent',
    ':where(.wr-form-field)',
    'background',
    'var(--wr-form-field-bg)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-shadow',
    'none',
    ':where(.wr-form-field)',
    'box-shadow',
    'var(--wr-form-field-shadow)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-order',
    '0',
    '.wr-form-field__control',
    'order',
    'var(--wr-form-field-control-order)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-basis',
    'auto',
    '.wr-form-field__control',
    'flex-basis',
    'var(--wr-form-field-control-basis)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-min-width',
    'auto',
    '.wr-form-field__control',
    'min-width',
    'var(--wr-form-field-control-min-width)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-control-line-height',
    'inherit',
    '.wr-form-field__control',
    'line-height',
    'var(--wr-form-field-control-line-height)',
  ],
  [
    'form',
    '.wr-form-field',
    '--wr-form-field-error-font-weight',
    'inherit',
    '.wr-form-field__error',
    'font-weight',
    'var(--wr-form-field-error-font-weight)',
  ],
  [
    'image-cropper',
    '.wr-image-cropper__handle',
    '--wr-image-cropper-handle-radius',
    '50%',
    '.wr-image-cropper__handle',
    'border-radius',
    'var(--wr-image-cropper-handle-radius)',
  ],
  [
    'input-otp',
    '.wr-input-otp',
    '--wr-input-otp-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-input-otp__cell:focus',
    'box-shadow',
    'var(--wr-input-otp-focus-shadow)',
  ],
  [
    'select',
    '.wr-select',
    '--wr-select-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-select--open .wr-select__trigger',
    'box-shadow',
    'var(--wr-select-focus-shadow)',
  ],
  [
    'select',
    '.wr-select',
    '--wr-select-font-weight',
    'normal',
    ':where(button.wr-select__trigger)',
    'font-weight',
    'var(--wr-select-font-weight)',
  ],
  [
    'radio',
    '.wr-radio',
    '--wr-radio-border-width',
    '1px',
    '.wr-radio__dot',
    'border',
    'var(--wr-radio-border-width) solid var(--wr-radio-border)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-hover-bg',
    'transparent',
    '.wr-segmented__option:hover:not(:disabled):not(.wr-segmented__option--selected):where(:not([aria-disabled=true]))',
    'background',
    'var(--wr-segmented-hover-bg)',
  ],
  [
    'segmented',
    '.wr-segmented',
    '--wr-segmented-divider',
    'none',
    '.wr-segmented__option + .wr-segmented__option',
    'border-inline-start',
    'var(--wr-segmented-divider)',
  ],
  [
    'avatar',
    '.wr-avatar',
    '--wr-avatar-content-color',
    'inherit',
    '.wr-avatar',
    'color',
    'var(--wr-avatar-content-color, inherit)',
  ],
  [
    'bottom-nav',
    '.wr-bottom-nav',
    '--wr-bottom-nav-current-icon-color',
    'var(--wr-bottom-nav-current-color)',
    '.wr-bottom-nav__item--current .wr-bottom-nav__icon',
    'color',
    'var(--wr-bottom-nav-current-icon-color)',
  ],
  [
    'slider',
    '.wr-slider',
    '--wr-slider-thumb-width',
    'var(--wr-slider-thumb-size)',
    '.wr-slider__thumb',
    'width',
    'var(--wr-slider-thumb-width)',
  ],
  [
    'slider',
    '.wr-slider',
    '--wr-slider-thumb-height',
    'var(--wr-slider-thumb-size)',
    '.wr-slider__thumb',
    'height',
    'var(--wr-slider-thumb-height)',
  ],
  [
    'slider',
    '.wr-slider',
    '--wr-slider-thumb-radius',
    '50%',
    '.wr-slider__thumb',
    'border-radius',
    'var(--wr-slider-thumb-radius)',
  ],
  [
    'slider',
    '.wr-slider',
    '--wr-slider-mark-radius',
    '50%',
    '.wr-slider__mark',
    'border-radius',
    'var(--wr-slider-mark-radius)',
  ],
  [
    'switch',
    '.wr-switch',
    '--wr-switch-track-border',
    'transparent',
    '.wr-switch__track',
    'border',
    'var(--wr-switch-track-border-width) solid var(--wr-switch-track-border)',
  ],
  [
    'switch',
    '.wr-switch',
    '--wr-switch-track-border-width',
    '0px',
    '.wr-switch__track',
    'border',
    'var(--wr-switch-track-border-width) solid var(--wr-switch-track-border)',
  ],
  [
    'switch',
    '.wr-switch',
    '--wr-switch-thumb-radius',
    '50%',
    '.wr-switch__thumb',
    'border-radius',
    'var(--wr-switch-thumb-radius)',
  ],
  [
    'speed-dial',
    '.wr-speed-dial__trigger',
    '--wr-speed-dial-radius',
    '50%',
    '.wr-speed-dial__trigger',
    'border-radius',
    'var(--wr-speed-dial-radius)',
  ],
  [
    'speed-dial',
    '.wr-speed-dial__action',
    '--wr-speed-dial-action-radius',
    '50%',
    '.wr-speed-dial__action',
    'border-radius',
    'var(--wr-speed-dial-action-radius)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-active-bg',
    'var(--wr-stepper-accent-soft)',
    '.wr-stepper__header--active .wr-stepper__indicator',
    'background',
    'var(--wr-stepper-indicator-active-bg)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-active-border',
    'var(--wr-stepper-accent)',
    '.wr-stepper__header--active .wr-stepper__indicator',
    'border-color',
    'var(--wr-stepper-indicator-active-border)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-active-color',
    'var(--wr-stepper-accent-ink)',
    '.wr-stepper__header--active .wr-stepper__indicator',
    'color',
    'var(--wr-stepper-indicator-active-color)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-indicator-border-width',
    '1.5px',
    '.wr-stepper__indicator',
    'border',
    'var(--wr-stepper-indicator-border-width) solid var(--wr-stepper-indicator-border)',
  ],
  [
    'stepper',
    '.wr-stepper',
    '--wr-stepper-connector-width',
    '1.5px',
    '.wr-stepper__connector',
    'height',
    'var(--wr-stepper-connector-width)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-head-border',
    'var(--wr-table-border)',
    '.wr-table__th',
    'border-bottom',
    'var(--wr-table-head-border-width) solid var(--wr-table-head-border)',
  ],
  [
    'table',
    '.wr-table',
    '--wr-table-head-border-width',
    '1px',
    '.wr-table__th',
    'border-bottom',
    'var(--wr-table-head-border-width) solid var(--wr-table-head-border)',
  ],
  [
    'table',
    '.wr-table-filter__panel',
    '--wr-table-filter-search-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-table-filter__search:focus',
    'box-shadow',
    'var(--wr-table-filter-search-focus-shadow)',
  ],
  [
    'charts/bar-chart',
    '.wr-bar-chart',
    '--wr-bar-chart-text-align',
    'center',
    '.wr-bar-chart__label',
    'text-align',
    'var(--wr-bar-chart-text-align)',
  ],
  [
    'charts/line-chart',
    '.wr-line-chart',
    '--wr-line-chart-rest-line-width',
    'var(--wr-line-chart-line-width)',
    '.wr-line-chart__line:where(:not([data-wr-series="0"]))',
    'stroke-width',
    'var(--wr-line-chart-rest-line-width)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-side-toggle-grow',
    '0',
    '.wr-chart-legend--start > .wr-chart-legend__item > .wr-chart-legend__toggle, .wr-chart-legend--end > .wr-chart-legend__item > .wr-chart-legend__toggle',
    'flex-grow',
    'var(--wr-chart-legend-side-toggle-grow)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-dot-radius',
    '50%',
    '.wr-chart-legend__swatch--dot',
    'border-radius',
    'var(--wr-chart-legend-dot-radius)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-line-width',
    '1rem',
    '.wr-chart-legend__swatch--line',
    'width',
    'var(--wr-chart-legend-line-width)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-value-margin',
    '0px',
    '.wr-chart-legend__value',
    'margin-inline-start',
    'var(--wr-chart-legend-value-margin)',
  ],
  [
    'charts/chart-legend',
    ':where(.wr-chart-legend)',
    '--wr-chart-legend-value-font-weight',
    'inherit',
    '.wr-chart-legend__value',
    'font-weight',
    'var(--wr-chart-legend-value-font-weight)',
  ],
  [
    'statistic',
    '.wr-statistic',
    '--wr-statistic-label-font-weight',
    'inherit',
    '.wr-statistic__label',
    'font-weight',
    'var(--wr-statistic-label-font-weight)',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-indicator-width',
    '2px',
    '.wr-tabs__tab',
    'border-bottom',
    'var(--wr-tabs-indicator-width) solid transparent',
  ],
  [
    'tabs',
    '.wr-tabs',
    '--wr-tabs-border-width',
    '1px',
    '.wr-tabs__strip',
    'box-shadow',
    'var(--wr-tabs-strip-shadow, inset 0 calc(-1 * var(--wr-tabs-border-width)) 0 var(--wr-tabs-border))',
  ],
  [
    'toast',
    '.wr-toast',
    '--wr-toast-stripe',
    'var(--wr-toast-accent)',
    '.wr-toast',
    'border-inline-start',
    '3px solid var(--wr-toast-stripe)',
  ],
  [
    'tree',
    '.wr-tree',
    '--wr-tree-trigger-focus-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-focus-field-halo)',
    '.wr-tree--open .wr-tree__trigger',
    'box-shadow',
    'var(--wr-tree-trigger-focus-shadow)',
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

describe('brockinger hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, _hook, _value, reader, property, read) => {
    expect(declared(entry, reader).get(property)).toBe(read);
  });

  it('keeps the padding of a button whatever its border', () => {
    const button = declared('button', '.wr-btn');
    expect(button.get('--_border-extra')).toBe('calc(var(--wr-btn-border-width) - 1px)');
    expect(button.get('padding')).toContain('- var(--_border-extra)');
  });

  it('keeps the thumb of a switch inside a track that has a border', () => {
    expect(declared('switch', '.wr-switch__track').get('box-sizing')).toBe('border-box');
    expect(declared('switch', '.wr-switch__thumb').get('inset-inline-start')).toContain(
      'var(--wr-switch-track-border-width)'
    );
  });
});

describe('brockinger theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('brockinger');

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

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/brockinger']).toEqual({ sass: './themes/brockinger/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-brockinger', '1']]);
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
    expect(root.get('--wr-brockinger-paper')).toBe('light-dark(#ffffff, #0b0b0b)');
    expect(root.get('--wr-brockinger-ink')).toBe('light-dark(#0b0b0b, #ffffff)');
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
        if (property.startsWith('--wr-brockinger-')) known.add(property);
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

  it('ships no font and names none it has no right to', () => {
    expect(root.get('--wr-font-family-base')).toBe("'Helvetica Neue', helvetica, 'TeX Gyre Heros', arial, sans-serif");
    // `rules()` drops every at-rule, so this reads the sheet itself.
    expect(compileSass("@use 'themes/brockinger';")).not.toContain('@font-face');
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) expect(property).not.toContain('helvetica');
    }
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
    expect(root.get('--wr-shadow-overlay')).toBe('0 0 0 1px var(--wr-brockinger-ink)');
    expect(root.get('--wr-shadow-modal')).toBe('0 0 0 3px var(--wr-brockinger-ink)');
    expect(themeOf('.wr-dialog-panel').get('--wr-dialog-panel-border')).toBe('var(--wr-brockinger-ink)');
    expect(themeOf('.wr-dropdown-menu').get('--wr-dropdown-border')).toBe('var(--wr-brockinger-ink)');
  });

  it('makes the primary the ink and keeps the red private', () => {
    expect(root.get('--wr-color-primary')).toBe('var(--wr-brockinger-ink)');
    expect(root.get('--wr-color-primary-contrast')).toBe('var(--wr-brockinger-paper)');
    expect(root.get('--wr-brockinger-red')).toBe('#e2001a');
    expect(themeOf('.wr-tabs').get('--wr-tabs-indicator')).toBe('var(--wr-brockinger-red)');
    expect(themeOf('.wr-calendar').get('--wr-calendar-today-shadow')).toBe('inset 0 -4px 0 var(--wr-brockinger-red)');
    expect(themeOf('.wr-stepper').get('--wr-stepper-indicator-active-bg')).toBe('var(--wr-brockinger-red)');
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-brockinger-ink', '--wr-brockinger-paper'],
      ['--wr-brockinger-ink', '--wr-brockinger-fill'],
      ['--wr-brockinger-ink', '--wr-brockinger-fill-strong'],
      ['--wr-brockinger-muted', '--wr-brockinger-paper'],
      ['--wr-brockinger-muted', '--wr-brockinger-fill'],
      ['--wr-brockinger-muted', '--wr-brockinger-fill-strong'],
      ['--wr-brockinger-red-ink', '--wr-brockinger-paper'],
      ['--wr-brockinger-red-contrast', '--wr-brockinger-red'],
      ['--wr-color-success-contrast', '--wr-color-success'],
      ['--wr-color-warning-contrast', '--wr-color-warning'],
      ['--wr-color-success-ink', '--wr-brockinger-paper'],
      ['--wr-color-warning-ink', '--wr-brockinger-paper'],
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

  it('frames a bare field with 2px, and with 5px when focused', () => {
    expect(root.get('--wr-brockinger-frame')).toBe('inset 0 0 0 1px var(--wr-brockinger-ink)');
    expect(root.get('--wr-brockinger-frame-focus')).toBe('inset 0 0 0 4px var(--wr-brockinger-ink)');
    expect(themeOf('.wr-input').get('--wr-input-shadow')).toBe('var(--wr-brockinger-frame)');
    expect(themeOf('.wr-input:focus').get('--wr-input-shadow')).toBe('var(--wr-brockinger-frame-focus)');
    expect(themeOf('.wr-select').get('--wr-select-focus-shadow')).toBe('var(--wr-brockinger-frame-focus)');
  });

  it('draws a disabled field unlike an enabled one, and leaves it out of the hover', () => {
    expect(root.get('--wr-brockinger-field-off')).not.toBe(root.get('--wr-brockinger-field'));
    const FIELDS: [rest: string, bg: string, off: string, hover: string][] = [
      ['.wr-input', '--wr-input-bg', '.wr-input:disabled', '.wr-input:hover:not(:focus, :disabled, [readonly])'],
      [
        '.wr-select',
        '--wr-select-bg',
        '.wr-select.wr-select--disabled',
        '.wr-select:hover:not(.wr-select--disabled, .wr-select--readonly, .wr-select--open, :focus-within)',
      ],
      [
        '.wr-textarea:not(.wr-comment-composer__field)',
        '--wr-textarea-bg',
        '.wr-textarea:not(.wr-comment-composer__field).wr-textarea--disabled',
        '.wr-textarea:not(.wr-comment-composer__field):hover:not(.wr-textarea--focused, .wr-textarea--disabled, .wr-textarea--readonly)',
      ],
      [
        '.wr-cascader',
        '--wr-cascader-bg',
        '.wr-cascader.wr-cascader--disabled',
        '.wr-cascader:hover:not(.wr-cascader--disabled, .wr-cascader--readonly, .wr-cascader--open, :focus-within)',
      ],
    ];
    for (const [rest, bg, off, hover] of FIELDS) {
      expect(themeOf(rest).get(bg), rest).toBe('var(--wr-brockinger-field)');
      expect(themeOf(off).get(bg), off).toBe('var(--wr-brockinger-field-off)');
      expect(themeOf(hover).get(bg), hover).toBe('var(--wr-brockinger-field-hover)');
    }
  });

  it('draws a disabled button grey, at full opacity', () => {
    const off = themed.find(rule => rule.selector.includes('.wr-btn:is([disabled]') && !rule.media);
    const set = declarations(off?.body ?? '');
    expect(set.get('--wr-disabled-opacity')).toBe('1');
    expect(set.get('--wr-btn-bg')).toBe('var(--wr-brockinger-fill)');
    expect(set.get('--wr-btn-color')).toBe('var(--wr-brockinger-muted)');
    // No enabled rule reaches a disabled button.
    for (const rule of themed) {
      if (!rule.selector.includes('.wr-btn') || !declarations(rule.body).has('--wr-btn-bg') || rule === off) continue;
      for (const part of selectors(rule.selector)) {
        if (part.includes('.wr-btn:is([disabled]')) continue;
        expect(part.includes('[disabled], :disabled, .wr-btn--aria-disabled)'), part).toBe(true);
      }
    }
  });

  it('draws a field as a cell: label and hint on one line, the control under them', () => {
    const cell = themeOf('.wr-form-field');
    expect(cell.get('--wr-form-field-flow')).toBe('row wrap');
    expect(cell.get('--wr-form-field-control-order')).toBe('1');
    expect(cell.get('--wr-form-field-control-basis')).toBe('100%');
    expect(cell.get('--wr-form-field-shadow')).toBe('var(--wr-brockinger-cell-frame)');
    expect(cell.get('--wr-brockinger-cell-frame')).toBe('inset 0 0 0 2px var(--wr-brockinger-ink)');
    // The control inside carries no frame of its own.
    expect(cell.get('--wr-brockinger-frame')).toBe('none');
    expect(cell.get('--wr-brockinger-frame-focus')).toBe('none');
    expect(themeAt('.wr-form-field:focus-within').get('--wr-form-field-shadow')).toBe(
      'var(--wr-brockinger-cell-frame-focus)'
    );
  });

  it('shares one rule between neighbours only inside a form', () => {
    expect(themeOf('.wr-form').get('--wr-form-gap')).toBe('2px');
    expect(themeOf('.wr-form > .wr-form-field').get('--wr-brockinger-cell-frame')).toBe(
      '0 0 0 2px var(--wr-brockinger-ink)'
    );
    expect(themeOf('.wr-form-field').has('--wr-form-gap')).toBe(false);
  });

  it('keeps an invalid cell red under the pointer and in focus, above the rest rules', () => {
    const INVALID = `.wr-form-field.wr-form-field--invalid:not(${NOT_GROUP})`;
    for (const state of ['', ':hover', ':focus-within']) {
      const set = themeAt(INVALID + state);
      expect(set.get('--wr-form-field-bg'), state).toBe('var(--wr-brockinger-red)');
      expect(set.get('--wr-brockinger-field-ink'), state).toBe('var(--wr-brockinger-red-contrast)');
      expect(set.get('--wr-brockinger-field-muted'), state).toBe('var(--wr-brockinger-red-contrast)');
      expect(set.get('--wr-color-placeholder'), state).toBe('var(--wr-brockinger-red-contrast)');
      expect(set.get('--wr-brockinger-box-edge'), state).toBe('var(--wr-brockinger-red-contrast)');
    }
    // Two classes against the one class and one pseudo-class of the rest rules.
    expect(themeOf('.wr-form-field:hover').get('--wr-form-field-bg')).toBe('var(--wr-brockinger-fill)');
  });

  it('gives a field that holds other fields no box, whatever its state', () => {
    const group = '.wr-form-field:is(:has(.wr-form-field), .wr-schema-form__array > *)';
    for (const state of ['', ':hover', ':focus-within']) {
      const set = themeAt(group + state);
      expect(set.get('--wr-form-field-shadow'), state).toBe('none');
      expect(set.get('--wr-form-field-bg'), state).toBe('transparent');
    }
  });

  it('makes a choice with no field around it a cell of the form', () => {
    const choice = '.wr-form > :is(.wr-checkbox, .wr-checkbox-group, .wr-radio-group, .wr-switch)';
    expect(themeOf('.wr-form').get('--wr-form-choice-shadow')).toBe('0 0 0 2px var(--wr-brockinger-ink)');
    expect(themeOf(`${choice}:hover`).get('--wr-form-choice-bg')).toBe('var(--wr-brockinger-fill)');
    expect(themeOf('.wr-form > .wr-form').get('--wr-form-padding')).toBe('0px');
  });

  it('keeps the labels of a slider clear of its thumb', () => {
    const slider = themeOf('.wr-slider');
    const gap = 'calc((var(--wr-slider-thumb-height) - var(--wr-slider-track-height)) / 2 + 0.375rem)';
    expect(slider.get('--wr-slider-mark-gap')).toBe(gap);
    expect(slider.get('--wr-slider-label-margin-top')).toBe('var(--wr-slider-mark-gap)');
  });

  it('keeps the rings of a radar, which are its scale', () => {
    expect(root.get('--wr-chart-grid')).toBe('transparent');
    expect(themeOf('.wr-radar-chart').get('--wr-radar-chart-grid-color')).toBe('var(--wr-brockinger-rule)');
  });

  it('keeps the readout of a chart on paper, where the swatch of an ink series shows', () => {
    expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-tooltip-bg')).toBe('var(--wr-brockinger-ink)');
    expect(themeOf('.wr-chart-tooltip').has('--wr-tooltip-bg')).toBe(false);
    expect(root.get('--wr-chart-1')).toBe('var(--wr-brockinger-ink)');
  });

  it('says today in red in both calendars', () => {
    expect(themeOf('.wr-calendar').get('--wr-calendar-today-color')).toBe('var(--wr-brockinger-red-ink)');
    expect(themeOf('.wr-event-calendar__daynum').get('--wr-event-calendar-daynum-today-bg')).toBe(
      'var(--wr-brockinger-red)'
    );
  });

  it('greys a disabled cell, under the pointer too', () => {
    const off = themed.filter(
      rule => rule.selector.includes('.wr-form-field') && rule.selector.includes('.wr-input:disabled')
    );
    const parts = off.flatMap(rule => selectors(rule.selector));
    expect(parts.some(part => part.endsWith(':hover'))).toBe(true);
    for (const part of parts) {
      for (const choice of ['checkbox', 'radio', 'switch']) expect(part).toContain(`.wr-${choice}--disabled`);
    }
    for (const rule of off) {
      expect(declarations(rule.body).get('--wr-form-field-bg')).toBe('var(--wr-brockinger-fill-strong)');
      expect(declarations(rule.body).get('--wr-form-field-label-color')).toBe('var(--wr-brockinger-muted)');
    }
    expect(off.length).toBeGreaterThan(0);
  });

  it('gives a button, a strip and an editor in a cell the sizes of the page back', () => {
    const framed = themeOf('.wr-form-field :is(.wr-btn, .wr-segmented, .wr-editor):not(.wr-input-group *)');
    for (const size of ['sm', 'md', 'lg']) {
      const token = `--wr-control-padding-y-${size}`;
      expect(framed.get(token), token).toBe(root.get(token));
      expect(themeOf('.wr-form-field').get(token), token).toBe('0px');
    }
  });

  it('leaves an invalid cell red when it is read-only or disabled', () => {
    const locked = themed.filter(
      rule =>
        rule.selector.includes('.wr-form-field') &&
        (rule.selector.includes('[readonly]') || rule.selector.includes(':disabled'))
    );
    expect(locked.length).toBeGreaterThan(1);
    for (const rule of locked) {
      for (const part of selectors(rule.selector))
        expect(part).toContain(`:not(.wr-form-field--invalid, ${NOT_GROUP})`);
    }
  });

  it('keeps the text of a nested current page dark, where the sidebar has no fill', () => {
    expect(themeOf('.wr-sidebar').get('--wr-sidebar-row-active-color')).toBe('var(--wr-brockinger-paper)');
    expect(
      themeOf('.wr-sidebar__row--active:not(.wr-sidebar__row--level-1)').get('--wr-sidebar-row-active-color')
    ).toBe('var(--wr-brockinger-ink)');
  });

  it('sets paper on ink only where the ink is: the icon in the bar, the row in the sheet', () => {
    const BAR = ':is(.wr-bottom-nav, .wr-bottom-nav__sheet)';
    expect(themeOf(BAR).get('--wr-bottom-nav-current-color')).toBe('var(--wr-brockinger-ink)');
    expect(themeOf(BAR).get('--wr-bottom-nav-current-icon-color')).toBe('var(--wr-brockinger-paper)');
    expect(themeOf('.wr-bottom-nav__sheet').get('--wr-bottom-nav-current-color')).toBe('var(--wr-brockinger-paper)');
    expect(themeOf('.wr-avatar').get('--wr-avatar-content-color')).toBe('var(--wr-avatar-initials-color)');
  });

  it('keeps a disabled chosen box readable in an invalid cell', () => {
    const cell = themeAt(`.wr-form-field.wr-form-field--invalid:not(${NOT_GROUP})`);
    expect(cell.get('--wr-brockinger-box-on-disabled')).toBe('transparent');
    expect(cell.get('--wr-brockinger-box-mark')).toBe('var(--wr-brockinger-red-contrast)');
    expect(root.get('--wr-brockinger-box-on-disabled')).toBe('var(--wr-brockinger-muted)');
  });

  it('sets the sides of a selected list row in paper', () => {
    expect(themeOf('.wr-list__item--selected').get('--wr-list-aside-color')).toBe('var(--wr-brockinger-paper)');
  });

  it('keeps a chosen option ink under the pointer', () => {
    expect(themeOf('.wr-option--selected').get('--wr-option-hover-bg')).toBe('var(--wr-brockinger-ink)');
    expect(themeOf('.wr-cascader__opt--active').get('--wr-cascader-opt-hover-bg')).toBe('var(--wr-brockinger-ink)');
  });

  it('keeps the calendar button of a cell 24px wide', () => {
    expect(themeOf('.wr-form-field .wr-date-picker__trigger').get('--wr-input-group-padding-x')).toBe('0.25rem');
  });

  it('fills a chosen box with ink, and greys a disabled one', () => {
    expect(themeOf('.wr-checkbox').get('--wr-checkbox-border-width')).toBe('2px');
    expect(themeOf('.wr-checkbox:is(.wr-checkbox--checked, .wr-checkbox--indeterminate)').get('--wr-checkbox-bg')).toBe(
      'var(--wr-brockinger-box-on)'
    );
    expect(themeOf('.wr-checkbox.wr-checkbox--disabled').get('--wr-checkbox-border')).toBe(
      'var(--wr-brockinger-muted)'
    );
    expect(themeOf('.wr-switch.wr-switch--disabled').get('--wr-switch-track-border')).toBe(
      'var(--wr-brockinger-muted)'
    );
    expect(themeOf('.wr-radio.wr-radio--disabled').get('--wr-radio-border')).toBe('var(--wr-brockinger-muted)');
  });

  it('darkens the muted text and the hairline under prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-brockinger-muted')).toBe('light-dark(#3d3d3d, #cfcfcf)');
    expect(set.get('--wr-brockinger-rule')).toBe('light-dark(#8a8a8a, #8a8a8a)');
  });
});
