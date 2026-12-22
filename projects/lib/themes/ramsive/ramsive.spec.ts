import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';

/**
 * The `ramsive` theme and the hooks it was given, read from COMPILED CSS: jsdom
 * applies no stylesheet, so nothing rendered can show either.
 *
 * Two promises. A hook added for the theme defaults to what the component drew
 * before it existed, so an app without the theme renders as it did. And the
 * theme writes custom properties only, every one under the root attribute, so
 * loading the sheet changes nothing until the attribute is set.
 */
const strip = (css: string): string => css.replace(/\/\*[\s\S]*?\*\//g, '');

interface Rule {
  readonly selector: string;
  readonly body: string;
  readonly media: boolean;
}

/** Every style rule of `css`, flat, with whether an at-rule holds it. */
function rules(css: string): Rule[] {
  const out: Rule[] = [];
  let depth = 0;
  let start = 0;
  const heads: string[] = [];
  for (let i = 0; i < css.length; i++) {
    const char = css[i];
    if (char === '{') {
      heads.push(css.slice(start, i).trim());
      depth++;
      start = i + 1;
    } else if (char === '}') {
      const head = heads.pop() ?? '';
      if (!head.startsWith('@') && !css.slice(start, i).includes('{')) {
        out.push({
          selector: head.replace(/\s+/g, ' '),
          body: css.slice(start, i),
          media: heads.some(h => h.startsWith('@')),
        });
      }
      depth--;
      start = i + 1;
    } else if (char === ';' && depth === 0) {
      start = i + 1;
    }
  }
  return out;
}

/** The declarations of one rule body, by property; a later one wins. */
function declarations(body: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of body.split(';')) {
    const at = part.indexOf(':');
    if (at === -1) continue;
    map.set(
      part.slice(0, at).trim(),
      part
        .slice(at + 1)
        .trim()
        .replace(/\s+/g, ' ')
    );
  }
  return map;
}

/** The selectors of a list, split on the commas outside every parenthesis. */
function selectors(list: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let start = 0;
  for (let i = 0; i < list.length; i++) {
    if (list[i] === '(') depth++;
    else if (list[i] === ')') depth--;
    else if (list[i] === ',' && depth === 0) {
      out.push(list.slice(start, i).trim());
      start = i + 1;
    }
  }
  out.push(list.slice(start).trim());
  return out;
}

const sheets = new Map<string, Rule[]>();

function sheet(entry: string): Rule[] {
  let found = sheets.get(entry);
  if (found === undefined) {
    found = rules(strip(compileSass(`@use '${entry}/styles';`)));
    sheets.set(entry, found);
  }
  return found;
}

/** What the rules with exactly this selector, outside any at-rule, declare. */
function declared(entry: string, selector: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const rule of sheet(entry)) {
    if (rule.media || rule.selector !== selector) continue;
    for (const [property, value] of declarations(rule.body)) map.set(property, value);
  }
  return map;
}

/**
 * entry, the block that declares the hook, the hook, its default, then the
 * element and the property that read it.
 */
const HOOKS: [entry: string, block: string, hook: string, value: string, reader: string, property: string][] = [
  ['button', '.wr-btn', '--wr-btn-shadow', 'none', '.wr-btn', 'box-shadow'],
  ['button', '.wr-btn', '--wr-btn-active-translate', 'none', ':where(.wr-btn:active)', 'translate'],
  ['button', '.wr-btn-group', '--wr-btn-group-filter', 'none', '.wr-btn-group', 'filter'],
  ['knob', '.wr-knob', '--wr-knob-cap-bg', 'transparent', '.wr-knob__surface::before', 'background'],
  ['knob', '.wr-knob', '--wr-knob-cap-shadow', 'none', '.wr-knob__surface::before', 'box-shadow'],
  [
    'input',
    '.wr-input',
    '--wr-input-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-input-ring)',
    '.wr-input',
    'box-shadow',
  ],
  [
    'input',
    '.wr-input-group',
    '--wr-input-group-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-input-group-ring)',
    '.wr-input-group',
    'box-shadow',
  ],
  [
    'textarea',
    '.wr-textarea',
    '--wr-textarea-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-textarea-ring)',
    '.wr-textarea',
    'box-shadow',
  ],
  ['select', '.wr-select', '--wr-select-shadow', 'none', '.wr-select__trigger', 'box-shadow'],
  ['cascader', '.wr-cascader', '--wr-cascader-shadow', 'none', '.wr-cascader__trigger', 'box-shadow'],
  ['tree', '.wr-tree', '--wr-tree-trigger-shadow', 'none', '.wr-tree__trigger', 'box-shadow'],
  [
    'color-picker',
    '.wr-color-picker__field',
    '--wr-color-picker-field-shadow',
    'none',
    '.wr-color-picker__field input',
    'box-shadow',
  ],
  [
    'comment',
    '.wr-comment-composer',
    '--wr-comment-composer-shadow',
    '0 0 0 var(--wr-focus-field-halo-width) var(--wr-comment-composer-ring)',
    '.wr-comment-composer',
    'box-shadow',
  ],
  ['progress', '.wr-progress', '--wr-progress-track-shadow', 'none', '.wr-progress', 'box-shadow'],
  ['input-otp', '.wr-input-otp', '--wr-input-otp-shadow', 'none', '.wr-input-otp__cell', 'box-shadow'],
  ['switch', '.wr-switch', '--wr-switch-track-shadow', 'none', '.wr-switch__track', 'box-shadow'],
  ['slider', '.wr-slider', '--wr-slider-track-shadow', 'none', '.wr-slider__track', 'box-shadow'],
  ['slider', '.wr-slider', '--wr-slider-thumb-shadow', 'none', '.wr-slider__thumb', 'box-shadow'],
  ['checkbox', '.wr-checkbox', '--wr-checkbox-shadow', 'none', '.wr-checkbox__box', 'box-shadow'],
  ['radio', '.wr-radio', '--wr-radio-shadow', 'none', '.wr-radio__dot', 'box-shadow'],
  ['segmented', '.wr-segmented', '--wr-segmented-shadow', 'none', '.wr-segmented', 'box-shadow'],
  [
    'date-picker',
    '.wr-time-picker',
    '--wr-time-picker-cell-bg',
    'var(--wr-time-picker-bg)',
    '.wr-time-picker__input',
    'background',
  ],
  ['date-picker', '.wr-time-picker', '--wr-time-picker-cell-shadow', 'none', '.wr-time-picker__input', 'box-shadow'],
  [
    'table',
    '.wr-table-filter__panel',
    '--wr-table-filter-search-bg',
    'transparent',
    '.wr-table-filter__search',
    'background',
  ],
  [
    'table',
    '.wr-table-filter__panel',
    '--wr-table-filter-search-shadow',
    'none',
    '.wr-table-filter__search',
    'box-shadow',
  ],
  [
    'table',
    '.wr-table-filter__panel',
    '--wr-table-filter-check-bg',
    'transparent',
    '.wr-table-filter__check',
    'background',
  ],
  [
    'command-palette',
    '.wr-command-palette__hint',
    '--wr-command-palette-hint-bg',
    'transparent',
    '.wr-command-palette__hint',
    'background',
  ],
  [
    'command-palette',
    '.wr-command-palette__hint',
    '--wr-command-palette-hint-shadow',
    'none',
    '.wr-command-palette__hint',
    'box-shadow',
  ],
  [
    'command-palette',
    '.wr-command-palette__option-shortcut',
    '--wr-command-palette-option-shortcut-shadow',
    'none',
    '.wr-command-palette__option-shortcut',
    'box-shadow',
  ],
];

/** entry, the block that declares the hook, the hook, the row whose bar reads it. */
const CURSORS: [entry: string, block: string, hook: string, row: string][] = [
  ['tree', '.wr-tree, .wr-tree-panel', '--wr-tree-row-cursor', '.wr-tree__row--active'],
  ['select', '.wr-select-panel', '--wr-option-cursor', '.wr-option--active'],
  ['mention', '.wr-mention-panel', '--wr-mention-panel-option-cursor', '.wr-mention-panel__option--active'],
];

describe('theme hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s: %s declares %s as %s', (entry, block, hook, value) => {
    expect(declared(entry, block).get(hook)).toBe(value);
  });

  it.each(HOOKS)('%s: %s %s is read by %s', (entry, _block, hook, _value, reader, property) => {
    expect(declared(entry, reader).get(property)).toBe(`var(${hook})`);
  });

  it.each(CURSORS)('%s: the keyboard bar reads %s %s, the primary by default', (entry, block, hook, row) => {
    expect(declared(entry, block).get(hook)).toBe('var(--wr-color-primary)');
    expect(declared(entry, `${row}::before`).get('border-inline-start')).toBe(`2px solid var(${hook})`);
  });

  it('keeps the squircle a button draws where the browser has one', () => {
    expect(declared('button', '.wr-btn').get('--wr-btn-corner-shape')).toBe('squircle');
    const supported = sheet('button').filter(rule => rule.media && rule.selector === '.wr-btn');
    expect(supported.map(rule => declarations(rule.body).get('corner-shape'))).toContain('var(--wr-btn-corner-shape)');
  });

  it('sets no hook outside its base rule, so no state moves', () => {
    for (const [entry, , hook] of HOOKS) {
      const setters = sheet(entry).filter(rule => declarations(rule.body).has(hook));
      expect(
        setters.map(rule => rule.selector),
        hook
      ).toHaveLength(1);
    }
  });
});

describe('ramsive theme', { timeout: COMPILE_TIMEOUT }, () => {
  const SCOPE = ':root[data-wr-theme=ramsive]';
  const all = rules(strip(compileSass("@use 'themes/ramsive';")));
  const themed = all.filter(rule => rule.selector.includes('data-wr-theme'));
  const root = new Map<string, string>();
  for (const rule of themed) {
    if (rule.selector !== SCOPE || rule.media) continue;
    for (const [property, value] of declarations(rule.body)) root.set(property, value);
  }

  /** A field: its block, what marks it disabled or read-only, and its focus. */
  const FIELDS: [selector: string, block: string, locked: string, focus: string | null][] = [
    ['.wr-input', 'input', ':disabled, [readonly]', ':focus'],
    ['.wr-input-group', 'input-group', ':has(> .wr-input:disabled), :has(> .wr-input[readonly])', ':focus-within'],
    [
      '.wr-textarea:not(.wr-comment-composer__field)',
      'textarea',
      '.wr-textarea--disabled, .wr-textarea--readonly',
      '.wr-textarea--focused',
    ],
    ['.wr-select', 'select', '.wr-select--disabled, .wr-select--readonly', null],
    ['.wr-cascader', 'cascader', '.wr-cascader--disabled, .wr-cascader--readonly', null],
    [
      '.wr-comment-composer',
      'comment-composer',
      '.wr-comment-composer--disabled, .wr-comment-composer--readonly',
      ':focus-within',
    ],
  ];

  /** What marks each of them disabled alone. */
  const DISABLED: Record<string, string> = {
    input: ':disabled',
    'input-group': ':has(> .wr-input:disabled)',
    textarea: '.wr-textarea--disabled',
    select: '.wr-select--disabled',
    cascader: '.wr-cascader--disabled',
    'comment-composer': '.wr-comment-composer--disabled',
  };

  /** What the theme sets on `selector`, written without the scope, outside any at-rule. */
  const themeOf = (selector: string): Map<string, string> => {
    const map = new Map<string, string>();
    for (const rule of themed) {
      if (rule.media || rule.selector !== `${SCOPE} ${selector}`) continue;
      for (const [property, value] of declarations(rule.body)) map.set(property, value);
    }
    return map;
  };

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/ramsive']).toEqual({ sass: './themes/ramsive/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(20);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    // Everything else in the compilation is the token layer the sheet loads,
    // and the marker that says this sheet is loaded.
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-ramsive', '1']]);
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
    expect(root.get('--wr-color-canvas')).toBe('light-dark(#ebeae6, var(--wr-color-gray-950))');
    expect(root.get('--wr-ramsive-inset')).toBe('light-dark(#f3f2ef, var(--wr-color-gray-950))');
  });

  it('leaves the intents and the surface alone', () => {
    for (const rule of themed) {
      if (rule.selector !== SCOPE) continue;
      for (const property of declarations(rule.body).keys()) {
        // Amber text alone goes deeper: on this canvas it misses 4.5:1 on its own tint.
        if (property === '--wr-color-warning-ink') continue;
        expect(property).not.toMatch(/^--wr-color-(primary|success|warning|danger|info|surface|gray)/);
      }
    }
  });

  it('builds the dark side from the greys the token layer already has', () => {
    for (const name of ['inset', 'key-top', 'key-bottom', 'key-hover', 'key-pressed']) {
      const value = root.get(`--wr-ramsive-${name}`) ?? '';
      const dark = value.slice(value.indexOf(',') + 1);
      expect(dark, name).toMatch(/var\(--wr-color-gray-/);
      expect(dark, name).not.toMatch(/#[0-9a-f]{3,8}/i);
    }
  });

  it('hands the canvas back to the surface under prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    expect(more.map(rule => declarations(rule.body).get('--wr-color-canvas'))).toEqual(['var(--wr-color-surface)']);
  });

  it('warms the fills and the hairlines in light, and keeps the dark steps', () => {
    const steps: Record<string, string> = {
      'color-hover': 'gray-2',
      'color-fill-subtle': 'gray-1',
      'color-fill': 'gray-2',
      'color-fill-strong': 'gray-3',
      'border-subtle': 'gray-3',
      'border-base': 'gray-4',
      'border-strong': 'gray-600',
    };
    for (const [role, step] of Object.entries(steps)) {
      expect(root.get(`--wr-${role}`), role).toMatch(
        new RegExp(`^light-dark\\(#[0-9a-f]{6}, var\\(--wr-color-${step}\\)\\)$`)
      );
    }
  });

  it('hands the hairlines and the amber ink back to the contrast layer', () => {
    const block = (list: Rule[], selector: string): Map<string, string> =>
      new Map(
        list.filter(rule => rule.media && rule.selector === selector).flatMap(rule => [...declarations(rule.body)])
      );
    const tokens = rules(strip(compileSass("@use 'theme/styles';")));
    const layer = block(tokens, ':root');
    const more = block(themed, SCOPE);
    for (const name of ['--wr-border-strong', '--wr-color-warning-ink']) {
      expect(layer.get(name), name).toBeDefined();
      expect(more.get(name), name).toBe(layer.get(name));
    }
    // The layer deepens the steps these two read.
    expect(more.get('--wr-border-base')).toBe('var(--wr-color-gray-4)');
    expect(more.get('--wr-border-subtle')).toBe('var(--wr-color-gray-3)');
  });

  it('draws a neutral button as a raised key that a press moves down', () => {
    const rest = themed.find(rule => rule.selector.startsWith(`${SCOPE} .wr-btn:is(:not(.wr-btn--ghost`));
    const key = declarations(rest?.body ?? '');
    expect(key.get('--wr-btn-bg')).toBe('var(--wr-ramsive-key)');
    expect(key.get('--wr-btn-border')).toBe('transparent');
    expect(key.get('--wr-btn-shadow')).toBe('var(--wr-ramsive-highlight), var(--wr-ramsive-shadow-key)');
    expect(key.get('--wr-btn-active-translate')).toBe('0 1px');

    const pressed = themed.find(
      rule => rule.selector.startsWith(`${SCOPE} .wr-btn:is(:not(.wr-btn--ghost`) && rule.selector.endsWith(':active')
    );
    expect(declarations(pressed?.body ?? '').get('--wr-btn-shadow')).toBe('var(--wr-ramsive-shadow-pressed)');
  });

  it('fills an intent with its own steps, the ones that already carry its label', () => {
    for (const name of ['primary', 'success', 'warning', 'danger', 'info']) {
      const fill = themeOf(`.wr-btn:is(.wr-btn--${name}, [color=${name}])`);
      expect(fill.get('--wr-ramsive-fill')).toBe(`var(--wr-color-${name})`);
      expect(fill.get('--wr-ramsive-fill-dark')).toBe(`var(--wr-color-${name}-dark)`);
      expect(fill.get('--wr-ramsive-fill-darker')).toBe(`var(--wr-color-${name}-darker)`);
    }
    const filled = themed.find(rule =>
      rule.selector.startsWith(`${SCOPE} .wr-btn:is(.wr-btn--primary, [color=primary], `)
    );
    expect(declarations(filled?.body ?? '').get('--wr-btn-bg')).toBe(
      'linear-gradient(var(--wr-ramsive-fill), var(--wr-ramsive-fill-dark)) border-box'
    );
  });

  it('casts one shadow for joined buttons, from the group', () => {
    const group = themed.find(rule => rule.selector.startsWith(`${SCOPE} .wr-btn-group:not(:has(`));
    expect(declarations(group?.body ?? '').get('--wr-btn-group-filter')).toMatch(/^drop-shadow\(.*drop-shadow\(/);

    const segments = themed.filter(rule => rule.selector.startsWith(`${SCOPE} .wr-btn-group > .wr-btn`));
    expect(segments.length).toBeGreaterThan(0);
    for (const rule of segments) {
      const shadow = declarations(rule.body).get('--wr-btn-shadow');
      expect(['none', 'var(--wr-ramsive-highlight)', 'var(--wr-ramsive-pressed)'], rule.selector).toContain(shadow);
    }
    expect(root.get('--wr-ramsive-highlight')).toMatch(/^inset /);
    expect(root.get('--wr-ramsive-pressed')).toMatch(/^inset /);
  });

  it('draws the move buttons of a transfer as neutral keys', () => {
    const key = themed.find(rule => rule.selector.startsWith(`${SCOPE} .wr-btn:is(:not(.wr-btn--ghost`));
    expect(key?.selector).toContain('.wr-transfer__move');
    expect(themeOf('.wr-btn.wr-transfer__move').get('--wr-btn-color')).toBe('var(--wr-color-on-surface)');
  });

  it('marks a chosen row in the text colour on a neutral fill', () => {
    const rows: [selector: string, hook: string][] = [
      [':is(.wr-tree, .wr-tree-panel)', '--wr-tree-row-selected'],
      ['.wr-list', '--wr-list-selected'],
      ['.wr-date-range-presets', '--wr-date-range-presets-active'],
      ['.wr-select-panel', '--wr-option-selected'],
      ['.wr-cascader-panel', '--wr-cascader-opt-active'],
    ];
    for (const [selector, hook] of rows) {
      expect(themeOf(selector).get(`${hook}-bg`), hook).toBe('var(--wr-color-fill-strong)');
      expect(themeOf(selector).get(`${hook}-color`), hook).toBe('var(--wr-color-on-surface)');
    }
  });

  it('keeps a selected row through hover, and marks the keyboard cursor in the text colour', () => {
    expect(
      themeOf(':is(.wr-tree__row--selected:not([aria-checked]), .wr-tree__sticky-row--selected)').get(
        '--wr-tree-row-hover-bg'
      )
    ).toBe('var(--wr-color-fill-strong)');
    expect(themeOf('.wr-table').get('--wr-table-row-selected')).toBe('var(--wr-color-fill-strong)');
    const text = 'var(--wr-color-on-surface)';
    expect(themeOf(':is(.wr-tree, .wr-tree-panel)').get('--wr-tree-row-cursor')).toBe(text);
    expect(themeOf('.wr-select-panel').get('--wr-option-cursor')).toBe(text);
    expect(themeOf('.wr-mention-panel').get('--wr-mention-panel-option-cursor')).toBe(text);
  });

  it('presses the current view of an event calendar in, in the text colour', () => {
    const view = themed.find(rule => rule.selector.includes('.wr-event-calendar__view.wr-btn[aria-pressed=true]'));
    const hooks = declarations(view?.body ?? '');
    expect(hooks.get('--wr-btn-color')).toBe('var(--wr-color-on-surface)');
    expect(hooks.get('--wr-btn-bg')).toBe('var(--wr-ramsive-key-pressed)');
    expect(hooks.get('--wr-btn-shadow')).toBe('var(--wr-ramsive-pressed)');
  });

  it('keeps the danger edge of a focused invalid textarea', () => {
    const field = '.wr-textarea:not(.wr-comment-composer__field)';
    const invalid = themed.find(rule => rule.selector === `${SCOPE} .wr-form-item--error ${field}`);
    const focus = themed.find(rule => rule.selector === `${SCOPE} ${field}.wr-textarea--focused`);
    expect(declarations(invalid?.body ?? '').get('--wr-textarea-border')).toBe('var(--wr-color-danger)');
    // The two weigh the same, so the later one wins.
    expect(themed.indexOf(invalid!)).toBeGreaterThan(themed.indexOf(focus!));
  });

  it('leaves a loaded avatar with no ring', () => {
    const avatars = themed.filter(rule => rule.selector.includes('.wr-avatar'));
    expect(avatars.length).toBeGreaterThan(0);
    for (const rule of avatars) {
      if (rule.selector === `${SCOPE} .wr-avatar-group`) continue;
      expect(rule.selector).toContain(':not(.wr-avatar--loaded');
    }
    expect(themeOf('.wr-avatar-group').get('--wr-avatar-group-more-bg')).toBe('var(--wr-color-fill-strong)');
  });

  it('rounds an icon-only button', () => {
    const round = themed.find(rule => rule.selector.includes('.wr-btn:has(> .wr-btn__label:empty)'));
    const hooks = declarations(round?.body ?? '');
    expect(hooks.get('--wr-btn-radius')).toBe('var(--wr-border-radius-pill)');
    expect(hooks.get('--wr-btn-corner-shape')).toBe('round');
  });

  it('turns a field into an inset well, and back to the surface on focus', () => {
    for (const [selector, block, , focus] of FIELDS) {
      if (focus === null) continue;
      const rest = themeOf(selector);
      expect(rest.get(`--wr-${block}-border`), selector).toBe('transparent');
      expect(rest.get(`--wr-${block}-shadow`), selector).toBe('var(--wr-ramsive-shadow-inset)');

      const focused = themeOf(`${selector}${focus}`);
      expect(focused.get(`--wr-${block}-border`), focus).toBe('var(--wr-color-primary)');
      expect(focused.get(`--wr-${block}-shadow`), focus).toBe(
        `0 0 0 var(--wr-focus-field-halo-width) var(--wr-${block}-ring)`
      );
    }
    expect(themeOf('.wr-select').get('--wr-select-shadow')).toBe('var(--wr-ramsive-shadow-inset)');
    expect(themeOf('.wr-input-otp').get('--wr-input-otp-shadow')).toBe('var(--wr-ramsive-shadow-inset)');
  });

  it('fills only an editable field, so a read-only one keeps its own fill', () => {
    for (const [selector, block, locked, focus] of FIELDS) {
      const hook = `--wr-${block}-bg`;
      const setters = themed.filter(
        rule => declarations(rule.body).has(hook) && rule.selector !== `${SCOPE} ${selector}${DISABLED[block]}`
      );
      expect(setters.length, hook).toBeGreaterThan(0);
      for (const rule of setters) {
        expect(rule.selector.startsWith(`${SCOPE} ${selector}:not(${locked})`), rule.selector).toBe(true);
      }
      expect(themeOf(`${selector}:not(${locked})`).get(hook), selector).toBe('var(--wr-ramsive-inset)');
      if (focus !== null) {
        expect(themeOf(`${selector}:not(${locked})${focus}`).get(hook), selector).toBe('var(--wr-color-surface)');
      }
    }
  });

  it('draws a disabled field as a flat plate, never the fill of the well', () => {
    for (const [selector, block] of FIELDS) {
      const disabled = themeOf(`${selector}${DISABLED[block]}`);
      expect(disabled.get(`--wr-${block}-bg`), block).toBe('var(--wr-ramsive-disabled)');
      expect(disabled.get(`--wr-${block}-shadow`), block).toBe('none');
    }
    expect(root.get('--wr-ramsive-disabled')).toBe('var(--wr-color-fill-strong)');
    expect(root.get('--wr-color-fill-strong')).not.toBe(root.get('--wr-ramsive-inset'));
  });

  it('leaves the field of a comment composer bare, since its frame is the well', () => {
    for (const rule of themed) {
      if (![...declarations(rule.body).keys()].some(property => property.startsWith('--wr-textarea-'))) continue;
      expect(rule.selector).toContain('.wr-textarea:not(.wr-comment-composer__field)');
    }
  });

  it('keeps the danger edge of a focused invalid group, above its primary focus edge', () => {
    const weight = (selector: string): number => (selector.match(/[.[]|:(?!not|is|where|has)/g) ?? []).length;
    const focus = `${SCOPE} .wr-input-group:focus-within`;
    const invalid = [
      `${SCOPE} .wr-form-field--invalid .wr-form-field__control .wr-input-group`,
      `${SCOPE} .wr-date-picker.wr-date-picker--invalid .wr-input-group`,
      `${SCOPE} .wr-date-range-picker.wr-date-range-picker--invalid .wr-input-group`,
    ];
    for (const selector of invalid) {
      const rule = themed.find(r => selectors(r.selector).includes(selector));
      expect(rule, selector).toBeDefined();
      expect(declarations(rule?.body ?? '').get('--wr-input-group-border'), selector).toMatch(/danger|invalid-border/);
      expect(weight(selector), selector).toBeGreaterThan(weight(focus));
    }
    expect(themeOf('.wr-input-group:focus-within').get('--wr-input-group-shadow')).toBe(
      '0 0 0 var(--wr-focus-field-halo-width) var(--wr-input-group-ring)'
    );
  });

  it('gives every borderless control its border back under prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector !== SCOPE);
    const rest = themed.filter(rule => !rule.media);
    const hooks = [
      '--wr-input-border',
      '--wr-input-group-border',
      '--wr-textarea-border',
      '--wr-select-border',
      '--wr-cascader-border',
      '--wr-tree-trigger-border',
      '--wr-color-picker-field-border',
      '--wr-comment-composer-border',
      '--wr-time-picker-cell-border',
      '--wr-table-filter-search-border',
      '--wr-checkbox-border',
      '--wr-radio-border',
    ];
    for (const hook of hooks) {
      const erased = rest.filter(rule =>
        ['transparent', 'var(--wr-border-strong)'].includes(declarations(rule.body).get(hook) ?? '')
      );
      expect(erased.length, hook).toBeGreaterThan(0);
      for (const rule of erased) {
        // The same selector, so the same weight: later in the sheet it wins the
        // rest state and still loses to the focus and invalid rules.
        const restored = more.find(r => r.selector === rule.selector);
        expect(restored, `${hook} under more contrast`).toBeDefined();
        if (restored === undefined) continue;
        expect(declarations(restored.body).get(hook), hook).toBe('var(--wr-border-base)');
        expect(themed.indexOf(restored), hook).toBeGreaterThan(themed.indexOf(rule));
      }
    }
  });

  it('keeps the danger edge of an invalid field', () => {
    expect(themeOf('.wr-form-item--error .wr-input:not(:focus)').get('--wr-input-border')).toBe(
      'var(--wr-color-danger)'
    );
    expect(
      themeOf('.wr-form-field--invalid .wr-form-field__control .wr-input-group').get('--wr-input-group-border')
    ).toBe('var(--wr-form-field-invalid-border)');
  });

  it('insets tracks and unchecked boxes, and raises knobs and the selected segment', () => {
    expect(themeOf('.wr-switch').get('--wr-switch-track-shadow')).toBe('var(--wr-ramsive-shadow-track)');
    expect(root.get('--wr-ramsive-shadow-track')).toMatch(/inset 0 0 0 1px var\(--wr-border-strong\)$/);
    expect(themeOf('.wr-switch').get('--wr-switch-thumb')).toBe('var(--wr-ramsive-knob)');
    expect(themeOf('.wr-slider').get('--wr-slider-track-shadow')).toBe('var(--wr-ramsive-shadow-inset)');
    expect(themeOf('.wr-slider').get('--wr-slider-thumb-shadow')).toBe('var(--wr-ramsive-shadow-knob)');
    expect(themeOf('.wr-slider').get('--wr-slider-thumb')).toMatch(/^radial-gradient\(circle, /);
    expect(
      themeOf('.wr-checkbox:not(.wr-checkbox--checked, .wr-checkbox--indeterminate)').get('--wr-checkbox-shadow')
    ).toBe('var(--wr-ramsive-shadow-inset)');
    expect(themeOf('.wr-radio:not(.wr-radio--checked)').get('--wr-radio-shadow')).toBe(
      'var(--wr-ramsive-shadow-inset)'
    );
    // A small box keeps an edge, or it is lost on a tinted row.
    expect(
      themeOf('.wr-checkbox:not(.wr-checkbox--checked, .wr-checkbox--indeterminate)').get('--wr-checkbox-border')
    ).toBe('var(--wr-border-strong)');
    expect(themeOf('.wr-radio:not(.wr-radio--checked)').get('--wr-radio-border')).toBe('var(--wr-border-strong)');
    expect(themeOf('.wr-table-filter__panel').get('--wr-table-filter-check-border')).toBe('var(--wr-border-strong)');
    expect(themeOf('.wr-select-panel').get('--wr-select-panel-select-all-box-border')).toBe('var(--wr-border-strong)');
    expect(themeOf('.wr-segmented').get('--wr-segmented-shadow')).toBe('var(--wr-ramsive-shadow-inset)');
    expect(themeOf('.wr-segmented').get('--wr-segmented-selected-bg')).toBe('var(--wr-ramsive-key)');
  });

  it('keeps blue for the main action: tabs and the current page read the text colour', () => {
    expect(themeOf('.wr-tabs').get('--wr-tabs-color-active')).toBe('var(--wr-color-on-surface)');
    expect(themeOf('.wr-tabs').get('--wr-tabs-indicator')).toBe('var(--wr-color-on-surface)');
    const current = themed.find(rule => rule.selector.includes('.wr-pagination__page.wr-btn[aria-current=page]'));
    const hooks = declarations(current?.body ?? '');
    expect(hooks.get('--wr-btn-color')).toBe('var(--wr-color-on-surface)');
    expect(hooks.get('--wr-btn-bg')).toBe('var(--wr-ramsive-key-pressed)');
    expect(hooks.get('--wr-btn-shadow')).toBe('var(--wr-ramsive-shadow-pressed)');
  });

  it('marks the current item of a navigation in the text colour', () => {
    const text = 'var(--wr-color-on-surface)';
    const fill = 'var(--wr-color-fill-strong)';
    const sidebar = themeOf('.wr-sidebar');
    expect(sidebar.get('--wr-sidebar-row-active-bg')).toBe(fill);
    for (const part of ['color', 'icon', 'indicator']) {
      expect(sidebar.get(`--wr-sidebar-row-active-${part}`), part).toBe(text);
    }
    // The sheet of the bottom nav renders in the overlay, outside its host.
    const nav = themeOf(':is(.wr-bottom-nav, .wr-bottom-nav__sheet)');
    expect(nav.get('--wr-bottom-nav-current-bg')).toBe(fill);
    expect(nav.get('--wr-bottom-nav-current-color')).toBe(text);
    expect(themeOf('.wr-anchor').get('--wr-anchor-link-active-color')).toBe(text);
    expect(themeOf('.wr-anchor').get('--wr-anchor-link-active-indicator')).toBe(text);
    expect(themeOf('.wr-burger').get('--wr-burger-color-opened')).toBe(text);
  });

  it('nests corners: an inner radius is the outer one less the padding', () => {
    const px = (value: string | undefined): number => Number(/^(\d+)px$/.exec(value ?? '')?.[1]);
    expect(px(themeOf('.wr-card').get('--wr-card-radius'))).toBe(24);
    expect(px(themeOf('.wr-dialog-panel').get('--wr-dialog-radius'))).toBe(22);
    const footer = '.wr-dialog-panel .wr-dialog__footer .wr-btn:not(.wr-btn--pill, .wr-btn--squircle)';
    expect(px(themeOf(footer).get('--wr-btn-radius'))).toBe(22 - 12);

    const menu = themeOf('.wr-dropdown-menu');
    expect(px(themeOf('.wr-dropdown-item').get('--wr-dropdown-item-radius'))).toBe(
      px(menu.get('--wr-dropdown-radius')) - px(menu.get('--wr-dropdown-padding'))
    );

    expect(root.get('--wr-border-radius-base')).toBe('14px');
    expect(themeOf('.wr-select-panel').get('--wr-option-radius')).toBe('10px');
    expect(themeOf('.wr-cascader-panel').get('--wr-cascader-opt-radius')).toBe('10px');

    const calendar = themeOf('.wr-calendar');
    expect(px(themeOf('.wr-date-picker-overlay').get('--wr-date-picker-panel-radius'))).toBe(20);
    expect(px(themeOf('.wr-date-range-panel').get('--wr-date-range-panel-radius'))).toBe(20);
    expect(px(themeOf('.wr-date-time-panel__time').get('--wr-date-time-panel-time-radius'))).toBe(20);
    expect(px(themeOf('.wr-command-palette__option').get('--wr-command-palette-option-radius'))).toBe(
      px(themeOf('.wr-command-palette__panel').get('--wr-command-palette-panel-radius')) - 8
    );
    expect(themeOf('.wr-context-menu').get('--wr-context-menu-radius')).toBe(menu.get('--wr-dropdown-radius'));
    expect(px(calendar.get('--wr-calendar-day-radius'))).toBe(
      px(calendar.get('--wr-calendar-radius')) - px(calendar.get('--wr-calendar-padding'))
    );
  });

  it('paints the active menu item with the primary fill and its contrast label', () => {
    const active = themed.find(rule => rule.selector.includes('.wr-dropdown-item:not(.wr-dropdown-item--disabled)'));
    const hooks = declarations(active?.body ?? '');
    expect(hooks.get('--wr-dropdown-item-color')).toBe('var(--wr-color-primary-contrast)');
    expect(hooks.get('--wr-dropdown-item-bg-hover')).toBe(
      'linear-gradient(var(--wr-color-primary), var(--wr-color-primary-dark))'
    );
    expect(hooks.get('--wr-focus-ring-color')).toBe('var(--wr-color-primary-contrast)');

    const row = themeOf('.wr-context-menu-item');
    expect(row.get('--wr-context-menu-item-hover-bg')).toBe(hooks.get('--wr-dropdown-item-bg-hover'));
    expect(row.get('--wr-context-menu-item-hover-color')).toBe('var(--wr-color-primary-contrast)');
    // This item draws its ring outside, on the panel, where the contrast colour is lost.
    const rings = themed.filter(rule => declarations(rule.body).has('--wr-focus-ring-color'));
    expect(rings.some(rule => rule.selector.includes('.wr-context-menu-item'))).toBe(false);
  });

  it('softens every overlay through the shadow tokens', () => {
    expect(root.get('--wr-shadow-overlay')).toMatch(/0 24px 48px -16px/);
    expect(root.get('--wr-shadow-float')).toBe('var(--wr-shadow-overlay)');
    expect(root.get('--wr-shadow-modal')).toBe('var(--wr-shadow-overlay)');
  });

  it('reads only tokens and hooks that exist', () => {
    const known = new Set<string>();
    const entries = [
      'button',
      'input',
      'textarea',
      'select',
      'input-otp',
      'switch',
      'slider',
      'checkbox',
      'radio',
      'segmented',
      'keyboard',
      'tabs',
      'dialog',
      'dropdown',
      'date-picker',
      'calendar',
      'form',
      'cascader',
      'tree',
      'color-picker',
      'comment',
      'file-upload',
      'progress',
      'stepper',
      'carousel',
      'compare',
      'graph',
      'back-top',
      'speed-dial',
      'command-palette',
      'avatar',
      'list',
      'knob',
      'transfer',
      'sidebar',
      'bottom-nav',
      'burger',
      'anchor',
      'context-menu',
      'mention',
      'statistic',
      'table',
      'toast',
    ];
    for (const entry of entries) {
      for (const rule of sheet(entry)) for (const property of declarations(rule.body).keys()) known.add(property);
    }
    for (const rule of rules(strip(compileSass("@use 'card/styles/rules';")))) {
      for (const property of declarations(rule.body).keys()) known.add(property);
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-ramsive-')) known.add(property);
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
});
