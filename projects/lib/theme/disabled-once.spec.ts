/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';
import { themeSheet } from '../themes/spec-theme';

/** A field that paints the disabled colours is not faded on top of them. */
function css(name: string): string {
  return compileSass(`@use '${name}/styles';`);
}

function mount(html: string): void {
  document.body.innerHTML = html;
}

function declared(name: string, selector: string): Map<string, string> {
  return matchedDeclarations(css(name), document.querySelector(selector)!);
}

describe('a disabled control dims once', () => {
  beforeEach(() => document.body.replaceChildren());

  it.each(['input-number', 'input-otp', 'transfer', 'calendar'])(
    '%s does not fade its host',
    name => {
      mount(`<div class="wr-${name} wr-${name}--disabled"></div>`);

      expect(declared(name, `.wr-${name}`).has('opacity')).toBe(false);
    },
    COMPILE_TIMEOUT
  );

  it(
    'keeps a disabled tree select at full opacity and an inline tree faded',
    () => {
      mount(
        '<div class="wr-tree wr-tree--combobox wr-tree--disabled"></div><ul class="wr-tree wr-tree--disabled"></ul>'
      );

      expect(declared('tree', 'div').get('opacity')).toBe('1');
      expect(declared('tree', 'ul').get('opacity')).toBe('var(--wr-disabled-opacity)');
    },
    COMPILE_TIMEOUT
  );

  it(
    'takes the remove control off the chips of a disabled tree select',
    () => {
      // Read off the selector: it outweighs the later rule that shows the control.
      expect(css('tree')).toMatch(/\.wr-tree--combobox\.wr-tree--disabled \.wr-tree__chip-remove \{\s*display: none;/);
    },
    COMPILE_TIMEOUT
  );

  it(
    'does not fade the icon or the dash of a date field',
    () => {
      mount(
        '<div class="wr-date-range-picker wr-date-range-picker--disabled">' +
          '<span class="wr-date-range-picker__separator"></span>' +
          '<button class="wr-date-picker__trigger" disabled></button></div>'
      );

      expect(declared('date-picker', 'button').has('opacity')).toBe(false);
      expect(declared('date-picker', 'span').has('opacity')).toBe(false);
    },
    COMPILE_TIMEOUT
  );

  it(
    'reads the header of a disabled calendar as disabled',
    () => {
      mount(
        '<div class="wr-calendar wr-calendar--disabled"><button class="wr-calendar__label" disabled></button>' +
          '<div class="wr-calendar__weekdays"></div>' +
          '<button class="wr-calendar__day wr-calendar__day--selected" disabled></button></div>'
      );

      expect(declared('calendar', '.wr-calendar__label').get('opacity')).toBe('var(--wr-disabled-opacity)');
      expect(declared('calendar', '.wr-calendar__weekdays').get('opacity')).toBe('var(--wr-disabled-opacity)');
      expect(declared('calendar', '.wr-calendar__day').get('color')).toBe('var(--wr-calendar-accent-contrast)');
    },
    COMPILE_TIMEOUT
  );

  it(
    'leaves the buttons of a disabled pagination to the fade of the host',
    () => {
      mount('<div class="wr-pagination wr-pagination--disabled"><button class="wr-btn" disabled></button></div>');

      expect(declared('pagination', 'button').get('--wr-disabled-opacity')).toBe('1');
    },
    COMPILE_TIMEOUT
  );

  it(
    'mutes the ink howlivan gives the calendar button',
    () => {
      const off = themeSheet('howlivan').of(
        ':is(.wr-date-picker--disabled, .wr-date-range-picker--disabled) .wr-date-picker__trigger'
      );

      expect(off.get('--wr-date-picker-trigger-color')).toBeDefined();
    },
    COMPILE_TIMEOUT
  );
});
