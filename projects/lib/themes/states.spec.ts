/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declarations, selectors, sheet, THEMES, themeSheet } from './spec-theme';

// Compiled while the file loads, which has no timeout.
THEMES.forEach(themeSheet);

/** What the theme sets on the selectors that end in `end`, under any scope. */
function setOn(theme: string, end: RegExp): Map<string, string> {
  const found = new Map<string, string>();
  for (const rule of themeSheet(theme).themed) {
    if (!selectors(rule.selector).some(selector => end.test(selector))) continue;
    for (const [property, value] of declarations(rule.body)) found.set(property, value);
  }
  return found;
}

describe('a field answers the pointer', () => {
  it.each(['input', 'input-group', 'textarea', 'select', 'cascader', 'tree-trigger'])(
    'beckston sinks %s, which a light scheme can show',
    name => {
      const block = name === 'tree-trigger' ? 'tree--combobox' : name;
      const hover = setOn('beckston', new RegExp(`\\.wr-${block}(:not\\([^)]*\\))?(:where\\()?:hover:not`));
      expect(hover.get(`--wr-${name}-bg`)).toBe('var(--wr-beckston-sunk)');
    }
  );

  it('tufte draws the line of a text area', () => {
    const hover = setOn('tufte', /\.wr-textarea:not\([^)]*\):hover/);
    expect(hover.get('--wr-textarea-border')).toBe('var(--wr-tufte-line)');
  });
});

describe('a button answers the pointer and a press', () => {
  it('danneburn turns an info button, which is ink already, to silver', () => {
    const hover = setOn('danneburn', /:is\(\.wr-btn--info, \[color=info\]\):not\(.*\):hover$/);
    expect(hover.get('--wr-btn-bg')).toBe('var(--wr-danneburn-silver)');
  });

  it.each([
    ['beckston', 'outlined', /\.wr-btn--outlined.*:hover$/, /\.wr-btn--outlined.*:active$/],
    ['yamaeda', 'outlined', /\.wr-btn--outlined.*:hover$/, /\.wr-btn--outlined.*:active$/],
    ['yamaeda', 'default', /\.wr-btn:not\(\.wr-btn--ghost.*\):hover$/, /\.wr-btn:not\(\.wr-btn--ghost.*\):active$/],
  ])('%s presses its %s button apart from its hover', (theme, _, hover, active) => {
    expect(setOn(theme, active).get('--wr-btn-bg')).not.toBe(setOn(theme, hover).get('--wr-btn-bg'));
  });

  it('howlivan moves the label of a quiet button under a press', () => {
    const press = setOn('howlivan', /\.wr-btn--ghost.*:not\(:has\(.*\)\):active:not\(.*\)$/);
    expect(press.get('--wr-btn-label-shift')).toBe('1px');
  });
});

describe('a breadcrumb link answers the pointer', () => {
  it('takes its line from the hook under the pointer', () => {
    const hover = sheet('breadcrumbs').filter(rule => rule.selector.includes('.wr-breadcrumbs__link:hover'));
    expect(hover.map(rule => declarations(rule.body).get('text-decoration')).filter(Boolean)).toEqual([
      'var(--wr-breadcrumbs-link-decoration)',
    ]);
  });

  it.each([
    'tanakoike',
    'beckston',
    'ratzlaff',
    'kare',
    'tufte',
    'yamaeda',
    'imhof',
    'howlivan',
    'oxendrup',
    'dreybass',
    'wisskho',
    'chaudring',
    'herkins',
  ])('%s thickens it', theme => {
    const hover = setOn(theme, /\.wr-breadcrumbs__link:hover$/);
    expect(hover.get('--wr-breadcrumbs-link-decoration')).toMatch(/^underline [23]px$/);
  });
});

describe('the chevron of a chosen row', () => {
  it.each([
    ['howlivan', 'var(--wr-color-primary-contrast)'],
    ['kare', 'var(--wr-kare-ink)'],
  ])('%s draws it in the colour of the row', (theme, colour) => {
    const row = setOn(theme, /\.wr-table__tr--selected$/);
    expect(row.get('--wr-table-expand-btn-color')).toBe(colour);
    expect(row.get('--wr-table-tree-toggle-color')).toBe(colour);
  });

  it('ratzlaff draws it in the colour of the open option of a cascader', () => {
    const row = setOn('ratzlaff', /\.wr-cascader__opt--active$/);
    expect(row.get('--wr-cascader-opt-arrow-color')).toBe('var(--wr-ratzlaff-on-row)');
  });
});

describe('the arrow of a current sidebar group', () => {
  it.each([
    ['howlivan', 'var(--wr-color-primary-contrast)'],
    ['imhof', 'var(--wr-color-primary-contrast)'],
    ['kare', 'var(--wr-kare-page)'],
    ['oxendrup', 'var(--wr-color-primary-contrast)'],
    ['dreybass', 'var(--wr-dreybass-on-key)'],
    ['wisskho', 'var(--wr-color-primary-contrast)'],
    ['chaudring', '#ffffff'],
    ['herkins', 'var(--wr-color-primary-contrast)'],
    ['yamaeda', 'var(--wr-color-primary-contrast)'],
  ])('%s draws it for the fill of the row beside it', (theme, colour) => {
    const toggle = setOn(theme, /\] \.wr-sidebar__row--active \+ \.wr-sidebar__toggle$/);
    expect(toggle.get('--wr-sidebar-chevron')).toBe(colour);
    expect(toggle.get('--wr-sidebar-toggle-hover-color')).toBeDefined();
  });
});

describe('a button on a chosen row', () => {
  it('ratzlaff keeps the ink of an outlined one, which has a plate of its own', () => {
    const button = setOn('ratzlaff', /\.wr-table__tr--selected \.wr-btn:is\(\.wr-btn--outlined[^ ]* ?[^ ]*\)$/);
    expect(button.get('--wr-color-primary-ink')).toBe('var(--wr-ratzlaff-main-ink)');
  });

  it.each([
    ['brockinger', 'var(--wr-brockinger-fill-strong)'],
    ['danneburn', 'var(--wr-danneburn-silver-2)'],
  ])('%s answers the pointer in more than the fill of the row', (theme, fill) => {
    const table = themeSheet(theme).of('.wr-table');
    expect(table.get('--wr-table-tree-toggle-hover-bg')).toBe(fill);
    expect(table.get('--wr-table-row-selected')).not.toBe(fill);
    expect(setOn(theme, /\.wr-table__tr \.wr-btn.*pressed\)$/).get('--wr-btn-ghost-bg-hover')).toBe(fill);
  });
});

describe('a date panel with a time row', () => {
  it.each(['brockinger', 'rodkovsky', 'danneburn', 'beckston', 'tanakoike'])(
    '%s frames both halves in the line of the calendar',
    theme => {
      const { of } = themeSheet(theme);
      const width = of('.wr-calendar').get('--wr-calendar-border-width');
      expect(width).toBeDefined();
      expect(of('.wr-date-time-panel__time').get('--wr-date-time-panel-time-border-width')).toBe(width);
      expect(of('.wr-date-range-panel').get('--wr-date-range-panel-border-width')).toBe(width);
    }
  );

  it('ratzlaff draws it as the one plate a range with times is', () => {
    const { of } = themeSheet('ratzlaff');
    const calendar = of('.wr-date-time-panel .wr-calendar');
    const frame = of('.wr-date-range-panel').get('--wr-date-range-panel-border');
    expect(calendar.get('--wr-calendar-bg')).toBe('var(--wr-color-surface)');
    expect(calendar.get('--wr-calendar-border')).toBe(frame);
    expect(of('.wr-date-time-panel__time').get('--wr-date-time-panel-time-border')).toBe(frame);
  });

  it('kare leaves the shadow to the pane, which would cut it off inside', () => {
    const { of } = themeSheet('kare');
    expect(of('.wr-date-picker-overlay .wr-calendar').get('--wr-calendar-shadow')).toBe('none');
    expect(of('.wr-date-picker-overlay:has(.wr-calendar)').get('--wr-date-picker-panel-shadow')).toBeUndefined();
  });

  it.each(['tanakoike', 'yamaeda', 'imhof'])('%s closes it in the corners of its pane', theme => {
    const { of } = themeSheet(theme);
    const corners = of('.wr-calendar').get('--wr-corners');
    expect(corners).toBeDefined();
    expect(of('.wr-date-time-panel__time').get('--wr-corners')).toBe(corners);
    expect(of('.wr-date-range-panel').get('--wr-corners')).toBe(corners);
  });
});

describe('a read-only field with something beside it', () => {
  it.each([
    ['tanakoike', 'var(--wr-tanakoike-edge-focus)'],
    ['ratzlaff', 'var(--wr-ratzlaff-focus)'],
  ])('%s still shows its focus', (theme, border) => {
    const focus = setOn(theme, /\.wr-input-group:has\(> \.wr-input\[readonly\]\):focus-within$/);
    expect(focus.get('--wr-input-group-border')).toBe(border);
  });
});

describe('a focus ring that runs outside the current row', () => {
  it.each(['howlivan', 'imhof', 'ratzlaff'])('%s draws it for the sidebar and not for the row', theme => {
    const ring = setOn(theme, /\.wr-sidebar--collapsed \.wr-sidebar__row--active$/);
    expect(ring.get('--wr-focus-ring-color')).toBe(`var(--wr-${theme}-focus)`);
  });

  it('kare draws it for the page and not for the negative', () => {
    const ring = setOn('kare', /\.wr-cascader__opt--active, \.wr-tree__row--selected\)$/);
    expect(ring.get('--wr-focus-ring-color')).toBe('light-dark(#1648cd, #7ca9ff)');
  });
});

describe('a focus ring in the colour of its row', () => {
  it.each([
    ['brockinger', 'var(--wr-brockinger-paper)'],
    ['imhof', 'var(--wr-imhof-side)'],
  ])('%s parts it from a collapsed sidebar row by the ground', (theme, ground) => {
    const ring = setOn(theme, /\.wr-sidebar--collapsed \.wr-sidebar__row--active$/);
    expect(ring.get('--wr-focus-ring-shadow')).toBe(`inset 0 0 0 2px ${ground}`);
  });
});

describe('the count over the icon of a collapsed sidebar', () => {
  it.each(['ratzlaff', 'tanakoike', 'yamaeda', 'imhof', 'tufte'])('%s puts it on an opaque plate', theme => {
    const row = setOn(theme, /\.wr-sidebar--collapsed \.wr-sidebar__row$/);
    for (const state of ['badge-bg', 'badge-hover-bg']) {
      expect(row.get(`--wr-sidebar-${state}`)).toBeDefined();
      expect(row.get(`--wr-sidebar-${state}`)).not.toContain('transparent');
    }
  });
});

describe('the chips of a field', () => {
  it('beckston gives them no plate, so none shows on the fill of the pointer', () => {
    const { of } = themeSheet('beckston');
    expect(of('.wr-select').get('--wr-select-chip-bg')).toBe('transparent');
  });
});

describe('the selection bar', () => {
  it('ends in the line of the head it covers', () => {
    const bar = sheet('table').filter(rule => rule.selector.endsWith('.wr-table__selection-bar'));
    expect(bar.map(rule => declarations(rule.body).get('border-bottom')).filter(Boolean)).toEqual([
      'var(--wr-table-head-border-width) solid var(--wr-table-head-border)',
    ]);
  });

  it('is no negative in kare, whose bar is white', () => {
    const bars = themeSheet('kare').themed.filter(rule =>
      selectors(rule.selector).some(selector => selector.endsWith(' .wr-table__selection-bar'))
    );
    expect(bars).toEqual([]);
  });
});

describe('a context menu is drawn as a dropdown', () => {
  const themes = [
    'brockinger',
    'kare',
    'rodkovsky',
    'tufte',
    'oxendrup',
    'dreybass',
    'wisskho',
    'chaudring',
    'herkins',
  ];
  // What the two components call by different names.
  const renamed: Record<string, string> = { 'item-hover-bg': 'item-bg-hover' };
  const box = ['border', 'radius', 'padding', 'font-family'];
  const divider = ['divider-bg', 'divider-height', 'divider-margin-y'];
  const item = [
    ...['radius', 'padding-y', 'padding-x', 'color', 'disabled-color', 'hover-bg', 'font-size'],
    ...['text-transform', 'letter-spacing', 'label-shift'],
  ].map(name => `item-${name}`);

  it.each(themes)('%s sets the same values on both', theme => {
    const { of } = themeSheet(theme);
    const menu = [of('.wr-context-menu'), of('.wr-context-menu-divider'), of('.wr-context-menu-item')];
    const dropdown = [of('.wr-dropdown-menu'), of('.wr-dropdown-divider'), of('.wr-dropdown-item')];
    [box, divider, item].forEach((names, i) => {
      for (const name of names) {
        // The dropdown inverts the row in its state, the context menu by two hooks.
        if (name === 'item-hover-bg' && ['brockinger', 'rodkovsky'].includes(theme)) continue;
        const twin = dropdown[i].get(`--wr-dropdown-${renamed[name] ?? name}`);
        expect([name, menu[i].get(`--wr-context-menu-${name}`)]).toEqual([name, twin]);
      }
    });
  });

  it.each(themes)('%s keeps the ring inside a row that reaches the edge', theme => {
    expect(themeSheet(theme).of('.wr-context-menu-item').get('--wr-focus-ring-offset')).toBe('-2px');
  });

  it('marks the row of an open submenu', () => {
    const marked = sheet('context-menu').find(rule =>
      selectors(rule.selector).includes('.wr-context-menu-item[aria-expanded=true]')
    );
    expect(declarations(marked?.body ?? '').get('background')).toBe('var(--wr-context-menu-item-hover-bg)');
  });
});

describe('the tick box of a table filter', () => {
  it.each(['howlivan', 'kare', 'tanakoike', 'tufte', 'wisskho', 'chaudring', 'herkins'])(
    '%s draws it as its checkbox',
    theme => {
      const { of } = themeSheet(theme);
      const panel = of('.wr-table-filter__panel');
      const box = of('.wr-checkbox');
      const on = setOn(
        theme,
        /\.wr-checkbox(\.wr-checkbox--checked|:is\(\.wr-checkbox--checked, \.wr-checkbox--indeterminate\))$/
      );
      expect(panel.get('--wr-table-filter-check-size') ?? '1rem').toBe(box.get('--wr-checkbox-size'));
      expect(panel.get('--wr-table-filter-check-radius')).toBe(box.get('--wr-checkbox-radius'));
      expect(panel.get('--wr-table-filter-check-border-width')).toBe(box.get('--wr-checkbox-border-width'));
      expect(panel.get('--wr-table-filter-check-on-bg')).toBe(on.get('--wr-checkbox-bg'));
      expect(panel.get('--wr-table-filter-check-on-color')).toBe(on.get('--wr-checkbox-mark'));
    }
  );
});

describe('shapes', () => {
  it.each(['danneburn', 'tanakoike'])('%s rounds a tick box of a table filter as its checkbox', theme => {
    const radius = setOn(theme, /\.wr-table-filter__panel$/).get('--wr-table-filter-check-radius');
    const boxes = setOn(theme, /\.wr-checkbox(:is\(\.wr-checkbox--sm, \[size=sm\]\))?$/);
    expect(radius).toBe(boxes.get('--wr-checkbox-radius'));
  });

  it.each(['cascader', 'tree-trigger'])('danneburn keeps the fill of %s inside its line', name => {
    const block = name === 'tree-trigger' ? 'tree--combobox' : name;
    const rest = setOn('danneburn', new RegExp(`\\.wr-${block}$`));
    expect(rest.get(`--wr-${name}-bg`)).toBe('var(--wr-danneburn-field) padding-box');
  });
});

describe('a phone', () => {
  /** What the rules inside an at-rule set on the selectors that end in `end`. */
  const inMedia = (theme: string, end: RegExp): Map<string, string> =>
    new Map(
      themeSheet(theme)
        .themed.filter(rule => rule.media && selectors(rule.selector).some(selector => end.test(selector)))
        .flatMap(rule => [...declarations(rule.body)])
    );

  it.each(['howlivan', 'imhof', 'yamaeda', 'danneburn', 'oxendrup', 'dreybass'])(
    '%s keeps 44px sidebar rows for a finger',
    theme => {
      expect(inMedia(theme, /\.wr-sidebar$/).get('--wr-sidebar-row-height')).toBe('2.75rem');
    }
  );

  it.each(['tanakoike', 'tufte', 'yamaeda', 'imhof'])('%s keeps the calendar of a range on the screen', theme => {
    const width = setOn(theme, /\.wr-date-range-panel \.wr-calendar$/).get('--wr-calendar-width');
    expect(width).toMatch(/^min\([\d.]+rem, 100vw - 3\.25rem\)$/);
  });

  it.each(['beckston', 'tufte'])('%s widens the close button of an alert for a finger', theme => {
    expect(inMedia(theme, /\.wr-alert$/).get('--wr-alert-close-padding')).toBe('0.25rem 0.5rem');
  });
});

describe('a wrong field in focus is not the wrong field at rest', () => {
  it.each(['howlivan', 'danneburn'])('%s adds to the line in focus, on a closed trigger too', theme => {
    const rest = setOn(theme, /:is\(\.wr-form-item--error,.*--invalid\)$/);
    expect(rest.get(`--wr-${theme}-ring-focus`)).not.toBe(rest.get(`--wr-${theme}-ring`));
    const trigger = setOn(theme, /--invalid\) :is\(\.wr-select__trigger, .*\.wr-tree__trigger\)$/);
    expect(trigger.get('--wr-focus-ring-shadow')).toBeDefined();
  });
});

describe('a wrong choice keeps its box', () => {
  it('tufte colours the line a form field paints on it', () => {
    const boxes = setOn('tufte', /--invalid\) :is\(\.wr-checkbox, \.wr-radio\)$/);
    expect(boxes.get('--wr-form-field-invalid-border')).toBe('var(--wr-color-danger-ink)');
  });
});

describe('what stands on the red of a wrong field in brockinger', () => {
  it('writes the names of choices on the paper', () => {
    const choice = setOn('brockinger', /\.wr-form-item--error :is\(\.wr-checkbox, \.wr-radio, \.wr-switch\)$/);
    expect(choice.get('--wr-brockinger-field-ink')).toBe('var(--wr-brockinger-ink)');
  });

  it.each(['input-number', 'cascader', 'tree--combobox', 'date-picker', 'knob'])('turns the icons of %s', name => {
    const set = setOn('brockinger', new RegExp(`--invalid.* :is\\(.*\\.wr-${name}\\b.*\\)$`));
    expect(set.get('--wr-color-on-surface-muted')).toBe('var(--wr-brockinger-red-contrast)');
  });

  it('draws the ring of a close button in the colour of its mark', () => {
    const close = setOn('brockinger', /\.wr-alert \.wr-alert__close$/);
    expect(close.get('--wr-focus-ring-color')).toBe('var(--wr-alert-close)');
  });
});

describe('a chosen row is not the row under the pointer', () => {
  it.each(['tufte', 'beckston', 'yamaeda', 'imhof', 'oxendrup', 'dreybass', 'wisskho', 'chaudring', 'herkins'])(
    '%s fills them apart',
    theme => {
      const option = setOn(theme, /\.wr-(option|select-panel)$/);
      expect(option.get('--wr-option-selected-bg')).not.toBe(option.get('--wr-option-hover-bg'));
      const branch = setOn(theme, /\.wr-cascader(__opt|-panel)$/);
      expect(branch.get('--wr-cascader-opt-active-bg') ?? 'own').not.toBe(branch.get('--wr-cascader-opt-hover-bg'));
    }
  );

  it('yamaeda rings a chosen day in the colour of the focus, on the paper', () => {
    const day = setOn('yamaeda', /\.wr-calendar \.wr-calendar__day$/);
    expect(day.get('--wr-calendar-selected-focus-color')).toBe('var(--wr-yamaeda-focus)');
  });
});

describe('a wrong choice under the pointer keeps its red line', () => {
  it.each(['beckston', 'danneburn', 'tanakoike', 'ratzlaff', 'brockinger', 'rodkovsky', 'kare'])(
    '%s restates it on the box and the dot of a form item',
    theme => {
      const box = setOn(theme, /\.wr-form-item--error.* :is\(\.wr-checkbox.*\.wr-radio__dot\)$/);
      expect(box.get('--wr-checkbox-border')).toMatch(/danger|red/);
      expect(box.get('--wr-radio-border')).toMatch(/danger|red/);
    }
  );
});

describe('text holds 4.5:1', () => {
  it('rodkovsky writes "Today" on the ochre of the pointer in coal', () => {
    const hover = setOn('rodkovsky', /\.wr-calendar \.wr-calendar__today:where\(:hover:not\(:disabled\)\)$/);
    expect(hover.get('--wr-calendar-accent-ink')).toBe('var(--wr-rodkovsky-coal)');
  });

  it.each([
    ['brockinger', 'success'],
    ['brockinger', 'danger'],
    ['danneburn', 'warning'],
    ['ratzlaff', 'success'],
  ])('%s shifts the ink of a pressed quiet %s button', (theme, name) => {
    const pressed = setOn(theme, new RegExp(`\\.wr-btn--${name}.*:active$`));
    expect(pressed.get('--wr-btn-color')).toMatch(new RegExp(`^color-mix\\(in srgb, var\\(--wr-color-${name}-ink\\)`));
  });

  it('ratzlaff keeps the white label of a quiet button on a chosen row', () => {
    const { themed } = themeSheet('ratzlaff');
    const shift = themed.findIndex(rule => /\.wr-btn--success.*:active$/.test(rule.selector));
    const row = themed.findIndex(rule => /tr--selected .*\.wr-btn.*:active/.test(rule.selector));
    expect(shift).toBeGreaterThan(-1);
    expect(row).toBeGreaterThan(shift);
  });

  it('kare flips the plate under the chevron of a chosen row with the chevron', () => {
    const row = setOn('kare', /\.wr-table \.wr-table__tr--selected$/);
    expect(row.get('--wr-table-tree-toggle-hover-bg')).toBe('var(--wr-kare-sunk)');
  });

  it('brockinger shifts the red of today inside a chosen range', () => {
    const today = setOn('brockinger', /\.wr-calendar__day--in-range, \.wr-calendar__day--range-preview\)$/);
    expect(today.get('--wr-calendar-today-color')).toMatch(/^color-mix/);
  });

  it('rodkovsky puts a word badge of a hovered sidebar row on the sheet', () => {
    const hover = setOn('rodkovsky', /\.wr-sidebar__row:hover:not\(\.wr-sidebar__row--active\)$/);
    expect(hover.get('--wr-sidebar-badge-primary-bg')).toBe('var(--wr-rodkovsky-sheet)');
    expect(hover.get('--wr-sidebar-badge-danger-bg')).toBe('var(--wr-rodkovsky-sheet)');
  });

  it.each(['danneburn', 'imhof', 'tanakoike', 'yamaeda', 'oxendrup', 'dreybass', 'wisskho', 'chaudring', 'herkins'])(
    '%s draws a loading tag at full strength',
    theme => {
      expect(themeSheet(theme).of('.wr-tag').get('--wr-tag-loading-opacity')).toBe('1');
    }
  );

  it('keeps the loading tag of the default look dimmed', () => {
    const tag = sheet('badge').map(rule => declarations(rule.body));
    expect(tag.map(body => body.get('--wr-tag-loading-opacity')).filter(Boolean)).toEqual(['0.85']);
    expect(tag.some(body => body.get('opacity') === 'var(--wr-tag-loading-opacity)')).toBe(true);
  });
});

describe('a slider at its end on a phone', () => {
  it.each(['rodkovsky', 'tanakoike'])('%s pulls the rail in by what the thumb is wider than the gutter', theme => {
    const slider = setOn(theme, /\.wr-slider:not\(\.wr-slider--vertical, \[orientation=vertical\]\)$/);
    expect(slider.get('--wr-slider-padding-x')).toBe('max(0px, var(--wr-slider-thumb-size) / 2 - 1rem)');
  });
});

describe('a toggle that is on is not the button at rest', () => {
  it.each([
    ['brockinger', 'info', 'var(--wr-brockinger-fill-strong)'],
    ['danneburn', 'info', 'var(--wr-danneburn-silver-2)'],
    ['kare', 'primary', 'var(--wr-kare-sunk)'],
  ])('%s takes its %s toggle off the ink', (theme, intent, fill) => {
    const on = setOn(theme, new RegExp(`\\.wr-btn:is\\(\\.wr-btn--${intent}, \\[color=${intent}\\]\\):not\\(.*\\)$`));
    expect(on.get('--wr-btn-pressed-bg')).toBe(fill);
  });

  it('brockinger takes a chosen tag of the ink off the ink', () => {
    const tag = setOn('brockinger', /\.wr-tag:is\(\.wr-tag--primary,.*\):not\(.*\)$/);
    expect(tag.get('--wr-tag-selected-bg')).toBe('var(--wr-brockinger-fill-strong)');
  });

  it('ratzlaff draws a line round a neutral one', () => {
    const on = setOn('ratzlaff', /\.wr-btn\.wr-btn--pressed:not\(.*\)$/);
    expect(on.get('--wr-btn-pressed-shadow')).toMatch(/^inset 0 0 0 2px/);
  });
});

describe('an empty box answers the pointer', () => {
  it.each(['brockinger', 'kare', 'tufte', 'howlivan'])('%s fills the box and the dot', theme => {
    const box = setOn(theme, /:not\([^)]*--disabled\) \.wr-checkbox__label:hover \.wr-checkbox__box$/);
    const dot = setOn(theme, /:not\([^)]*--disabled\) \.wr-radio__label:hover \.wr-radio__dot$/);
    expect(box.get('--wr-checkbox-bg')).toBeDefined();
    expect(dot.get('--wr-radio-bg')).toBeDefined();
  });

  it('ratzlaff lights their edge', () => {
    const box = setOn(
      'ratzlaff',
      /:not\(\.wr-checkbox--checked[^)]*--disabled\) \.wr-checkbox__label:hover \.wr-checkbox__box$/
    );
    expect(box.get('--wr-checkbox-border')).toBe('var(--wr-ratzlaff-focus)');
  });
});

describe('the keyboard is seen on a chosen row', () => {
  it('kare sets the cursor into the plate', () => {
    const row = setOn('kare', /\.wr-option--selected\.wr-option--active$/);
    expect(row.get('--wr-option-cursor')).toBe('transparent');
    expect(row.get('--wr-option-selected-bg')).toMatch(/linear-gradient/);
  });

  it('ratzlaff rings a context menu item inside its row', () => {
    const item = setOn('ratzlaff', /\.wr-context-menu-item:is\(.*\)$/);
    expect(item.get('--wr-focus-ring-offset')).toBe('-3px');
  });

  it('rodkovsky rings the head of a table in the colour of its words', () => {
    const head = setOn('rodkovsky', /\.wr-table \.wr-table__th$/);
    expect(head.get('--wr-focus-ring-color')).toBe('var(--wr-table-head-color)');
  });
});

describe('a closed or wrong control is told from a live one', () => {
  it('howlivan rings a chosen box that is wrong, as an empty one', () => {
    const wrong = setOn('howlivan', /\.wr-form-field--invalid\) :is\(\.wr-checkbox, \.wr-radio\)$/);
    expect(wrong.get('--wr-checkbox-shadow')).toContain('var(--wr-color-danger)');
  });

  it.each(['cascader', 'tree-trigger', 'input-otp'])('danneburn dashes a disabled %s', name => {
    const block = name === 'tree-trigger' ? 'tree' : name;
    const off = setOn('danneburn', new RegExp(`\\.wr-${block}(--combobox)?\\.wr-${block}--disabled$`));
    expect(off.get(`--wr-${name}-border-style`)).toBe('dashed');
  });

  it('danneburn draws the wrong edge of a thin trigger two inside', () => {
    const wrong = setOn('danneburn', /\.wr-form-field--invalid\b.*/);
    expect(wrong.get('--wr-danneburn-wrong-edge')).toContain('2px');
  });

  it('rodkovsky closes the line of a wrong number, group, date and text area with its sign', () => {
    const framed = themeSheet('rodkovsky')
      .themed.map(rule => rule.selector)
      .join(' ');
    for (const block of [
      'wr-textarea',
      'wr-input-number',
      'wr-input-group',
      'wr-date-picker',
      'wr-date-range-picker',
    ]) {
      expect(framed).toMatch(new RegExp(`__control > :is\\([^)]*\\.${block}\\b`));
    }
  });

  it.each(['brockinger', 'rodkovsky'])('%s greys the field of a disabled slider and its like', theme => {
    const off = themeSheet(theme)
      .themed.map(rule => rule.selector)
      .join(' ');
    for (const block of ['segmented', 'slider', 'knob', 'rating']) {
      expect(off).toContain(`.wr-${block}--disabled`);
    }
  });

  it('tanakoike keeps a disabled switch that is on as quiet as one that is off', () => {
    const on = setOn('tanakoike', /\.wr-switch\.wr-switch--disabled\.wr-switch--checked$/);
    expect(on.get('--wr-switch-bg-checked')).toBe('var(--wr-tanakoike-sunk)');
  });

  it('tanakoike greys a disabled knob and does not fade it', () => {
    const knob = setOn('tanakoike', /\.wr-knob\.wr-knob--disabled$/);
    expect(knob.get('--wr-disabled-opacity')).toBe('1');
    expect(knob.get('--wr-knob-color')).toBe('var(--wr-tanakoike-muted)');
  });
});

describe('small text keeps its ratio', () => {
  it('danneburn leaves an outlined count unfilled', () => {
    const counts = themeSheet('danneburn').themed.filter(rule => rule.selector.includes('.wr-badge--count:not('));
    expect(counts.map(rule => rule.selector.includes('.wr-badge--outlined'))).toEqual([true]);
  });

  it.each(['brockinger', 'rodkovsky', 'danneburn'])('%s deepens the change of a chosen statistic', theme => {
    const chosen = setOn(theme, /\.wr-statistic--pressed$/);
    expect(chosen.get('--wr-statistic-delta-up-color')).toMatch(/^color-mix/);
    expect(chosen.get('--wr-statistic-delta-down-color')).toMatch(/^color-mix/);
  });

  it.each(['brockinger', 'rodkovsky', 'ramsive'])('%s keeps the ink of a loading tag', theme => {
    expect(themeSheet(theme).of('.wr-tag').get('--wr-tag-loading-opacity')).toBe('1');
  });

  it('ratzlaff sinks a row that is chosen and disabled', () => {
    const row = setOn('ratzlaff', /\.wr-list__item--selected\.wr-list__item--disabled$/);
    expect(row.get('--wr-list-selected-bg')).toBe('var(--wr-ratzlaff-sunk)');
    expect(row.get('--wr-disabled-opacity')).toBe('1');
  });

  it('tanakoike fits its calendar to a phone', () => {
    const phone = themeSheet('tanakoike').all.filter(rule => rule.selector.endsWith(' .wr-calendar'));
    expect(phone.map(rule => declarations(rule.body).get('--wr-calendar-width'))).toContain(
      'min(22.75rem, 100vw - 3.25rem)'
    );
  });
});

describe('small defects of a theme', () => {
  it.each([
    'howlivan',
    'imhof',
    'kare',
    'rodkovsky',
    'tufte',
    'yamaeda',
    'oxendrup',
    'dreybass',
    'wisskho',
    'chaudring',
    'herkins',
  ])('%s leaves a divider its colour', theme => {
    const divider = themeSheet(theme).of('.wr-divider');
    expect(divider.get('--wr-border-base')).toBeDefined();
    expect(divider.has('--wr-divider-color')).toBe(false);
  });

  it('beckston clears the eye of a loading switch for the spinner', () => {
    expect(setOn('beckston', /\.wr-switch\.wr-switch--loading$/).get('--wr-switch-thumb')).toBe(
      'var(--wr-beckston-card)'
    );
  });

  it.each(['danneburn', 'tanakoike', 'beckston', 'kare'])('%s closes the line of a closed split button', theme => {
    const group = setOn(theme, /\.wr-btn-group:not\(:has\(> \.wr-btn:not\(:disabled\)\)\)$/);
    expect(group.get('--wr-btn-group-divider')).toBeDefined();
  });

  it.each(['brockinger', 'rodkovsky', 'danneburn'])('%s draws no plate under a disabled arrow', theme => {
    const arrow = setOn(theme, /\.wr-pagination__nav \.wr-btn:is\(.*disabled.*\)$/);
    expect(arrow.get('--wr-btn-bg')).toBe('transparent');
  });

  it('tanakoike rings the x of a tag in the colour of its words', () => {
    expect(setOn('tanakoike', /\.wr-tag \.wr-tag__remove$/).get('--wr-focus-ring-color')).toBe('var(--wr-tag-color)');
  });

  it.each(['tanakoike', 'ratzlaff'])('%s gives the title of a calendar a corner of its own', theme => {
    expect(setOn(theme, /\.wr-calendar \.wr-calendar__label$/).get('--wr-calendar-day-radius')).toBeDefined();
  });
});

const TRIGGERS: [block: string, selector: string][] = [
  ['select', '.wr-select .wr-select__trigger'],
  ['cascader', '.wr-cascader .wr-cascader__trigger'],
  ['tree-trigger', '.wr-tree--combobox .wr-tree__trigger'],
];

describe('a closed trigger under the keyboard', () => {
  it('keeps the line of yamaeda, right and wrong', () => {
    for (const [, selector] of TRIGGERS) {
      const trigger = themeSheet('yamaeda').of(selector);
      expect(trigger.get('--wr-focus-ring-shadow'), selector).toBe('var(--wr-yamaeda-ring-focus)');
    }
  });

  it.each(['rodkovsky', 'tufte'])('%s draws the shadow its field has at work', theme => {
    for (const [block, selector] of TRIGGERS) {
      const trigger = themeSheet(theme).of(selector);
      expect(trigger.get('--wr-focus-ring-shadow'), selector).toBe(`var(--wr-${block}-focus-shadow)`);
    }
  });

  it('rodkovsky draws no outline over its frame', () => {
    for (const [, selector] of TRIGGERS) {
      expect(themeSheet('rodkovsky').of(selector).get('--wr-focus-ring-color'), selector).toBe('transparent');
    }
  });

  it('keeps the second line of a wrong field of kare', () => {
    for (const [, selector] of TRIGGERS) {
      const trigger = themeSheet('kare').of(selector);
      expect(trigger.get('--wr-focus-ring-shadow'), selector).toBe('var(--wr-kare-field-ring)');
    }
  });
});

describe('a wrong field of beckston in focus', () => {
  it('keeps its red edge round the blue', () => {
    const { themed } = themeSheet('beckston');
    const wrong = themed.find(rule => rule.selector.includes('.wr-date-picker--invalid'));
    expect(declarations(wrong?.body ?? '').get('--wr-beckston-edge-work')).toBe('var(--wr-color-danger-ink)');
    const group = setOn('beckston', /\.wr-input-group:focus-within$/);
    expect(group.get('--wr-input-group-border')).toBe('var(--wr-beckston-edge-work)');
  });

  it('draws a read-only group in focus as a read-only input', () => {
    const group = setOn('beckston', /\.wr-input-group:has\(> \.wr-input\[readonly\]\):focus-within$/);
    expect(group.get('--wr-input-group-border')).toBe('var(--wr-beckston-edge-work)');
    expect(group.get('--wr-input-group-shadow')).toContain('var(--wr-beckston-focus)');
  });
});
