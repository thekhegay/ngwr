import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

/**
 * The 16px floor under a field's text in `touch` density, read from the COMPILED
 * CSS since jsdom applies no stylesheet: the density sheet raises the floor in
 * `touch` only, and each field's own text reads its hook through it.
 */
const FLOOR = '--wr-density-field-font-min';

const sheets = new Map<string, string>();

function sheet(entry: string): string {
  let css = sheets.get(entry);
  if (css === undefined) {
    css = compileSass(`@use '${entry}/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
    sheets.set(entry, css);
  }
  return css;
}

/** The last value `selector` declares for `property`, or `null`. */
function declared(entry: string, selector: string, property: string): string | null {
  const bodies = [...sheet(entry).matchAll(/(?:^|\n)\s*([^{}@]+)\{([^{}]*)\}/g)]
    .filter(([, list]) => list.split(/,(?![^(]*\))/).some(part => part.trim().replace(/\s+/g, ' ') === selector))
    .map(([, , body]) => body)
    .join('\n');
  const all = [...bodies.matchAll(new RegExp(`(?:^|[\\s;])${property}:\\s*([^;]+);`, 'g'))];
  return all.at(-1)?.[1].trim().replace(/\s+/g, ' ') ?? null;
}

/** entry, the selector that draws the text, the hook its size comes from. */
const FIELDS: [entry: string, selector: string, hook: string][] = [
  ['input', '.wr-input', '--wr-input-font-size'],
  ['textarea', '.wr-textarea__native', '--wr-textarea-font-size'],
  ['input-otp', '.wr-input-otp__cell', '--wr-input-otp-font'],
  ['select', '.wr-select__trigger', '--wr-select-font-size'],
  ['select', '.wr-select__search-input', '--wr-select-font-size'],
  ['select', '.wr-select__tag-input', '--wr-select-font-size'],
  ['cascader', '.wr-cascader__trigger', '--wr-cascader-font-size'],
  ['date-picker', '.wr-time-picker__input', '--wr-time-picker-input-font-size'],
  ['table', '.wr-table-filter__search', '--wr-table-filter-search-font-size'],
  ['editor', '.wr-editor__surface', '--wr-editor-font-size'],
];

describe('field text in touch density', { timeout: COMPILE_TIMEOUT }, () => {
  it('raises the floor to 16px in touch only, for a fine pointer', () => {
    expect(declared('density', '[data-wr-density=touch]', FLOOR)).toBe('16px');
    for (const selector of ['[data-wr-density=sm]', '[data-wr-density=md]', '[data-wr-density=lg]']) {
      expect(declared('density', selector, FLOOR), selector).toBe('0px');
    }
    expect(sheet('density').split('@media')[0]).toMatch(/:root\s*\{[^}]*--wr-density-field-font-min: 0px;/);
  });

  it('raises the floor to 16px for a coarse pointer at any density', () => {
    const css = sheet('density').replace(/\s+/g, ' ');
    const coarse = '@media (pointer: coarse) { :root, [data-wr-density] { --wr-density-field-font-min: 16px; } }';

    expect(css).toContain(coarse);
    // After every preset, or their 0px would win at the same specificity.
    expect(css.indexOf(coarse)).toBeGreaterThan(css.lastIndexOf('[data-wr-density=touch] {'));
  });

  it('raises the floor for a coarse pointer with the theme alone, no density sheet', () => {
    const coarse = '@media (pointer: coarse) { :root { --wr-density-field-font-min: 16px; } }';

    for (const source of [`@use 'theme';`, `@use 'input/styles';`]) {
      expect(compileSass(source).replace(/\s+/g, ' '), source).toContain(coarse);
    }
  });

  it.each(FIELDS)('%s: %s reads its size through the floor', (entry, selector, hook) => {
    expect(declared(entry, selector, 'font-size')).toBe(`max(var(${hook}), var(${FLOOR}, 0px))`);
  });

  /** entry, the selector declaring the private line, the selector drawing it, the hook the line comes from. */
  const LINES: [entry: string, host: string, drawn: string, hook: string][] = [
    ['input', '.wr-input', '.wr-input', '--wr-input-line-height'],
    ['textarea', '.wr-textarea', '.wr-textarea__native', '--wr-textarea-line-height'],
    ['select', '.wr-select', '.wr-select__trigger', '--wr-select-line-height'],
    ['select', '.wr-select', '.wr-select__search-input', '--wr-select-line-height'],
    ['select', '.wr-select', '.wr-select__tag-input', '--wr-select-line-height'],
    ['cascader', '.wr-cascader', '.wr-cascader__trigger', '--wr-cascader-line-height'],
    ['date-picker', '.wr-time-picker__input', '.wr-time-picker__input', '--wr-time-picker-input-line-height'],
  ];

  it.each(LINES)('%s: %s keeps %s at 1.25 of the floor', (entry, host, drawn, hook) => {
    expect(declared(entry, host, '--_line')).toBe(`max(var(${hook}), calc(var(${FLOOR}, 0px) * 1.25))`);
    expect(declared(entry, drawn, 'line-height')).toBe('var(--_line)');
  });

  it('sizes the input from the same line', () => {
    expect(sheet('input')).toMatch(/block-size:\s*calc\(\s*var\(--_line\) \+/);
  });
});
