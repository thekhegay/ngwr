import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

/**
 * What grows for a finger, read from the COMPILED CSS since jsdom applies no
 * stylesheet: sizes that follow `touch` density, rows that follow the density
 * multiplier, and halos that exist under a coarse pointer only.
 */
const sheets = new Map<string, string>();

function sheet(entry: string): string {
  let css = sheets.get(entry);
  if (css === undefined) {
    css = compileSass(`@use '${entry}/styles';`)
      .replace(/\/\*[\s\S]*?\*\//g, '')
      .replace(/\s+/g, ' ');
    sheets.set(entry, css);
  }
  return css;
}

/** The declarations of every rule whose selector list holds exactly `selector`. */
function rules(entry: string, selector: string): string[] {
  return [...sheet(entry).matchAll(/(?<=^|[{}])\s*([^{}@]+?)\s*\{([^{}]*)\}/g)]
    .filter(([, list]) => list.split(/,(?![^(]*\))/).some(part => part.trim() === selector))
    .map(([, , body]) => body.trim());
}

/** The body of the `@media (pointer: coarse)` block that holds `selector`. */
function coarse(entry: string, selector: string): string {
  const blocks = sheet(entry).split('@media (pointer: coarse) {').slice(1);
  return blocks.find(block => block.includes(`${selector} {`))?.split('@media')[0] ?? '';
}

const TOUCH = ':where([data-wr-density=touch])';

describe('touch sizes', { timeout: COMPILE_TIMEOUT }, () => {
  it('gives the calendar 44px day cells and month arrows in touch density only', () => {
    expect(rules('calendar', `${TOUCH} .wr-calendar`)).toEqual([
      '--wr-calendar-width: 21rem; --wr-calendar-cell-size: 2.75rem;',
    ]);
    expect(rules('calendar', `${TOUCH} .wr-calendar__nav`)).toEqual(['width: 2.75rem; height: 2.75rem;']);

    // The defaults a desktop keeps.
    expect(rules('calendar', '.wr-calendar')[0]).toContain('--wr-calendar-cell-size: 2rem;');
    expect(rules('calendar', '.wr-calendar__nav')[0]).toContain('width: 1.75rem; height: 1.75rem;');
  });

  it.each([
    ['select', '.wr-option', '--wr-option-padding-y', '--wr-option-padding-x'],
    ['dropdown', '.wr-dropdown-item', '--wr-dropdown-item-padding-y', '--wr-dropdown-item-padding-x'],
    ['context-menu', '.wr-context-menu-item', '--wr-context-menu-item-padding-y', '--wr-context-menu-item-padding-x'],
  ])('%s: %s scales its block padding by the density', (entry, selector, y, x) => {
    expect(rules(entry, selector).join(' ')).toContain(`padding: calc(var(${y}) * var(--wr-density-y, 1)) var(${x});`);
  });

  it.each([
    ['checkbox', '.wr-checkbox__box::after'],
    ['radio', '.wr-radio__dot::before'],
    ['switch', '.wr-switch__track::after'],
  ])('%s: %s is a 2rem hit area under a coarse pointer only', (entry, selector) => {
    expect(coarse(entry, selector)).toMatch(
      new RegExp(`${selector.replace(/[.]/g, '\\.')} \\{[^}]*min-width: 2rem; min-height: 2rem;`)
    );
    expect(sheet(entry).split('@media (pointer: coarse) {')[0]).not.toContain(`${selector} {`);
  });

  it('keeps the dot of the radio on its own pseudo-element', () => {
    expect(rules('radio', '.wr-radio__dot::after').join(' ')).toContain('background: var(--wr-radio-dot);');
  });

  it('stands the input-number halves side by side in touch density only', () => {
    const steppers = '.wr-input-number__steppers.wr-input-group__affix';

    expect(rules('input-number', `${TOUCH} .wr-input-number ${steppers}`)).toEqual(['flex-direction: row;']);
    expect(rules('input-number', `${TOUCH} .wr-input-number .wr-input-number__step`)).toEqual(['min-width: 2.25rem;']);
    expect(rules('input-number', `.wr-input-number__steppers.wr-input-group__affix`)[0]).toContain(
      'flex-direction: column;'
    );
  });

  it.each([
    ['calendar', '.wr-calendar__nav'],
    ['calendar', '.wr-calendar__day'],
    ['calendar', '.wr-calendar__label'],
    ['calendar', '.wr-calendar__today'],
    ['calendar', '.wr-calendar__chip'],
    ['input-number', '.wr-input-number__step'],
    ['tabs', '.wr-tabs__tab'],
    ['segmented', '.wr-segmented__option'],
    ['checkbox', '.wr-checkbox__label'],
    ['radio', '.wr-radio__label'],
    ['switch', '.wr-switch__label'],
    ['button', '.wr-btn'],
  ])('%s: %s does not zoom on a double tap', (entry, selector) => {
    expect(rules(entry, selector).join(' ')).toContain('touch-action: manipulation;');
  });
});
