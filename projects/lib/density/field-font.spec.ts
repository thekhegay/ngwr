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
  it('raises the floor to 16px in touch only', () => {
    expect(declared('density', '[data-wr-density=touch]', FLOOR)).toBe('16px');
    for (const selector of [':root', '[data-wr-density=sm]', '[data-wr-density=md]', '[data-wr-density=lg]']) {
      expect(declared('density', selector, FLOOR), selector).toBe('0px');
    }
  });

  it.each(FIELDS)('%s: %s reads its size through the floor', (entry, selector, hook) => {
    expect(declared(entry, selector, 'font-size')).toBe(`max(var(${hook}), var(${FLOOR}, 0px))`);
  });
});
