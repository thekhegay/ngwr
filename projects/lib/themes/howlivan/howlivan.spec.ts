import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `howlivan` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

/** entry, the hook, its default, then the property that reads it. */
const HOOKS: [entry: string, hook: string, value: string, property: string][] = [
  ['badge', '--wr-tag-shadow', 'none', 'box-shadow'],
  ['badge', '--wr-tag-selected-shadow', 'inset 0 0 0 1px var(--wr-tag-selected-border)', 'box-shadow'],
  ['calendar', '--wr-calendar-nav-bg', 'transparent', 'background'],
  ['calendar', '--wr-calendar-nav-shadow', 'none', 'box-shadow'],
  ['dialog', '--wr-dialog-close-bg', 'transparent', 'background'],
  ['dialog', '--wr-dialog-close-shadow', 'none', 'box-shadow'],
  ['drawer', '--wr-drawer-title-bg', 'transparent', 'background'],
  ['drawer', '--wr-drawer-close-bg', 'transparent', 'background'],
  ['drawer', '--wr-drawer-close-shadow', 'none', 'box-shadow'],
  ['drawer', '--wr-drawer-close-top', '1.75rem', 'inset-block-start'],
  ['drawer', '--wr-drawer-close-end', '1.25rem', 'inset-inline-end'],
  ['stepper', '--wr-stepper-indicator-active-border-width', '3px', 'border-width'],
  ['table', '--wr-table-shadow', 'none', 'box-shadow'],
  ['table', '--wr-table-padding', '0px', 'padding'],
  ['table', '--wr-table-head-shadow', 'none', 'box-shadow'],
  ['toast', '--wr-toast-action-bg', 'transparent', 'background'],
  ['toast', '--wr-toast-action-shadow', 'none', 'box-shadow'],
  ['window', '--wr-window-padding', '0px', 'padding'],
  ['window', '--wr-window-chrome-action-shadow', 'none', 'box-shadow'],
  ['window', '--wr-window-chrome-action-margin', '0px', 'margin'],
  ['window', '--wr-window-taskbar-tab-shadow', 'none', 'box-shadow'],
  [
    'window',
    '--wr-window-taskbar-tab-active-shadow',
    'inset 0 -2px 0 var(--wr-window-taskbar-tab-active-indicator)',
    'box-shadow',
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

describe('howlivan hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s declares %s as %s', (entry, hook, value) => {
    const declaring = sheet(entry).filter(rule => !rule.media && declarations(rule.body).has(hook));
    expect(declaring.length).toBeGreaterThan(0);
    for (const rule of declaring) expect(declarations(rule.body).get(hook), rule.selector).toBe(value);
  });

  it.each(HOOKS)('%s reads %s', (entry, hook, _value, property) => {
    const readers = sheet(entry).filter(rule => declarations(rule.body).get(property)?.startsWith(`var(${hook}`));
    expect(readers.length).toBeGreaterThan(0);
  });

  it('lets a theme change the style of the focus line and what stands under it', () => {
    const tokens = new Map<string, string>();
    for (const rule of sheet('theme')) {
      if (rule.media || rule.selector !== ':root') continue;
      for (const [property, value] of declarations(rule.body)) tokens.set(property, value);
    }
    expect(tokens.get('--wr-focus-ring-style')).toBe('solid');
    expect(tokens.get('--wr-focus-ring-shadow')).toBe('initial');

    const ringed = sheet('checkbox').filter(
      rule => !rule.media && declarations(rule.body).get('outline')?.includes('focus-ring')
    );
    expect(ringed.length).toBeGreaterThan(0);
    for (const rule of ringed) {
      const set = declarations(rule.body);
      expect(set.get('outline')).toBe(
        'var(--wr-focus-ring-width) var(--wr-focus-ring-style, solid) var(--wr-focus-ring-color)'
      );
      expect(set.get('box-shadow')).toBe(
        'var(--wr-focus-ring-shadow, 0 0 0 var(--wr-focus-ring-offset) var(--wr-focus-ring-halo))'
      );
    }
  });

  it('lets a theme take the arrow off every panel', () => {
    const token = sheet('theme').find(
      rule => rule.selector === ':root' && declarations(rule.body).has('--wr-overlay-arrow-display')
    );
    expect(declarations(token?.body ?? '').get('--wr-overlay-arrow-display')).toBe('block');
    for (const entry of ['dropdown', 'popover', 'popconfirm']) {
      const arrows = sheet(entry).filter(rule => declarations(rule.body).get('transform') === 'rotate(45deg)');
      expect(arrows.length, entry).toBeGreaterThan(0);
      for (const rule of arrows) {
        expect(declarations(rule.body).get('display'), rule.selector).toBe('var(--wr-overlay-arrow-display)');
      }
    }
  });

  it('keeps the divider of a filled segment unless a theme gives the whole shadow', () => {
    const declaring = sheet('button').filter(rule => declarations(rule.body).has('--wr-btn-group-segment-shadow'));
    expect(declaring.length).toBeGreaterThan(0);
    for (const rule of declaring) expect(declarations(rule.body).get('--wr-btn-group-segment-shadow')).toBe('initial');
    const readers = sheet('button').flatMap(rule => {
      const value = declarations(rule.body).get('box-shadow');
      return value?.startsWith('var(--wr-btn-group-segment-shadow,') ? [value] : [];
    });
    expect(new Set(readers)).toEqual(
      new Set([
        'var(--wr-btn-group-segment-shadow, inset -1px 0 0 var(--wr-btn-group-divider))',
        'var(--wr-btn-group-segment-shadow, inset 1px 0 0 var(--wr-btn-group-divider))',
      ])
    );
  });
});

describe('howlivan theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('howlivan');

  const PAGE = 'var(--wr-howlivan-page)';
  const CARD = 'var(--wr-howlivan-card)';
  const INK = 'var(--wr-howlivan-ink)';
  const MAIN = 'var(--wr-color-primary)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;

  const RAISE =
    'inset -1px -1px var(--wr-howlivan-k), inset 1px 1px var(--wr-howlivan-hi), ' +
    'inset -2px -2px var(--wr-howlivan-lo), inset 2px 2px var(--wr-howlivan-hi2)';
  const SINK =
    'inset -1px -1px var(--wr-howlivan-hi), inset 1px 1px var(--wr-howlivan-lo), ' +
    'inset -2px -2px var(--wr-howlivan-hi2), inset 2px 2px var(--wr-howlivan-k)';
  const PRESS =
    'inset -1px -1px var(--wr-howlivan-hi), inset 1px 1px var(--wr-howlivan-k), inset 2px 2px var(--wr-howlivan-lo)';
  const CHECK = 'repeating-conic-gradient(var(--wr-howlivan-hi) 0 25%, var(--wr-howlivan-page) 0 50%) 0 0 / 2px 2px';
  const BAR = 'linear-gradient(90deg, light-dark(#0a1277, #1b2688), light-dark(#1470b8, #1d6ba8))';

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = PAIR.exec(value);
    expect(pair, name).not.toBeNull();
    return [pair?.[1] ?? '', pair?.[2] ?? ''];
  };

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/howlivan']).toEqual({ sass: './themes/howlivan/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-howlivan', '1']]);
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
    expect(root.get('--wr-howlivan-page')).toBe('light-dark(#d2d2ce, #2c2c2c)');
    expect(root.get('--wr-howlivan-card')).toBe('light-dark(#ffffff, #1e1e1e)');
    expect(root.get('--wr-howlivan-ink')).toBe('light-dark(#0c0c0c, #efefec)');
    expect(root.get('--wr-howlivan-hi')).toBe('light-dark(#ffffff, #6e6e6b)');
    expect(root.get('--wr-howlivan-hi2')).toBe('light-dark(#e6e6e3, #444442)');
    expect(root.get('--wr-howlivan-lo')).toBe('light-dark(#85857f, #151515)');
    expect(root.get('--wr-howlivan-k')).toBe('light-dark(#0c0c0c, #000000)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#10218b, #9aaaff)');
  });

  it('reads only tokens and hooks that exist', () => {
    const entries = [...readdirSync(LIB), ...readdirSync(join(LIB, 'charts')).map(name => `charts/${name}`)].filter(
      name => existsSync(join(LIB, name, 'styles', '_index.scss'))
    );
    const uses = entries.map((name, index) => `@use '${name}/styles' as e${index};`).join('\n');
    // The first is registered with the tokens: an `@property` is no rule. The
    // rest the components write on the element.
    const known = new Set<string>([
      '--wr-corners',
      '--wr-knob-stroke',
      '--wr-knob-value-color',
      '--wr-bar-chart-start',
      '--wr-bar-chart-size',
      '--wr-bar-chart-zero',
    ]);
    for (const rule of rules(strip(compileSass(uses)))) {
      for (const [property, value] of declarations(rule.body)) {
        known.add(property);
        // A hook with no declaration is one the component reads with a fallback.
        for (const [, name] of value.matchAll(/var\((--wr-[\w-]+),/g)) known.add(name);
      }
    }
    // The theme's own private values are the only names it may introduce.
    for (const rule of themed) {
      for (const property of declarations(rule.body).keys()) {
        if (property.startsWith('--wr-howlivan-')) known.add(property);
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

  it('ships no font, names faces a system carries and has two weights', () => {
    const source = readFileSync(join(LIB, 'themes', 'howlivan', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("tahoma, 'Segoe UI', verdana, sans-serif");
    expect(root.get('--wr-font-weight-medium')).toBe('400');
    for (const step of ['semibold', 'bold', 'extrabold']) expect(root.get(`--wr-font-weight-${step}`)).toBe('700');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (property.endsWith('font-weight') || property.endsWith('-weight')) {
          expect(value, `${rule.selector} ${property}`).toMatch(/^(400|700|var\(.+\))$/);
        }
      }
    }
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'howlivan', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Virginia Howlett and Kent Sullivan');
    expect(source.match(/virginia/gi)).toHaveLength(1);
    expect(source.match(/sullivan/gi)).toHaveLength(1);
  });

  it('rounds nothing, blurs nothing and writes no bare zero', () => {
    for (const step of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${step}`), step).toBe('none');
    }
    for (const step of ['sm', 'base', 'lg']) expect(root.get(`--wr-border-radius-${step}`), step).toBe('0px');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
      }
    }
  });

  it('raises a button with four lines and no border, and presses it in under the hand', () => {
    const button = themeOf('.wr-btn');
    expect(button.get('--wr-btn-border-width')).toBe('0px');
    expect(button.get('--wr-btn-shadow')).toBe(RAISE);
    expect(button.get('--wr-btn-font-weight')).toBe('400');
    const pressed = themed.filter(rule => {
      const set = declarations(rule.body);
      return rule.selector.includes('.wr-btn') && rule.selector.includes(':active') && set.has('--wr-btn-shadow');
    });
    expect(pressed.length).toBeGreaterThan(0);
    expect(pressed.map(rule => declarations(rule.body).get('--wr-btn-shadow'))).toContain(PRESS);
    for (const rule of pressed) {
      const set = declarations(rule.body);
      // Light leaves the top and the left of every pressed plate.
      expect(set.get('--wr-btn-shadow'), rule.selector).toContain('inset -1px -1px var(--wr-howlivan-hi)');
      expect(set.get('--wr-btn-shadow'), rule.selector).not.toContain('inset 1px 1px var(--wr-howlivan-hi)');
    }
    expect(pressed.some(rule => declarations(rule.body).get('--wr-btn-label-shift') === '1px')).toBe(true);
  });

  it('marks a toggle that is on with the check, pressed in and bold', () => {
    const button = themeOf('.wr-btn');
    expect(button.get('--wr-btn-pressed-bg')).toBe(CHECK);
    expect(button.get('--wr-btn-pressed-shadow')).toBe(PRESS);
  });

  it('shows the keyboard a dotted line inside the plate', () => {
    const button = themeOf('.wr-btn');
    expect(button.get('--wr-focus-ring-style')).toBe('dotted');
    expect(button.get('--wr-focus-ring-width')).toBe('1px');
    expect(button.get('--wr-focus-ring-color')).toBe('currentcolor');
    expect(button.get('--wr-focus-ring-offset')).toMatch(/^-\d+px$/);
  });

  it('keeps a pressed segment of a group pressed in', () => {
    const segment = themeOf('.wr-btn-group > .wr-btn.wr-btn--pressed');
    expect(segment.get('--wr-btn-group-segment-shadow')).toBe('var(--wr-btn-pressed-shadow)');
    expect(segment.get('--wr-btn-group-raised-shadow')).toBe('var(--wr-btn-pressed-shadow)');
  });

  it('tells the row of a menu under the keyboard from the one under the pointer', () => {
    for (const row of ['.wr-dropdown-item', '.wr-context-menu-item']) {
      const focus = themeOf(`${row}:focus-visible`);
      expect(focus.get('--wr-focus-ring-style'), row).toBe('dotted');
      expect(focus.get('--wr-focus-ring-width'), row).toBe('1px');
    }
  });

  it('draws the focus of a chosen day in the colour that reads on its fill', () => {
    const day = themed.find(rule => declarations(rule.body).has('--wr-calendar-selected-focus-color'));
    expect(declarations(day?.body ?? '').get('--wr-calendar-selected-focus-color')).toBe(
      'var(--wr-color-primary-contrast)'
    );
  });

  it('draws one line round a field with round ends, not the straight lines of a well', () => {
    for (const block of ['input', 'input-group', 'textarea', 'select', 'cascader', 'input-otp']) {
      const round = themed.filter(
        rule => rule.selector.includes(`.wr-${block}--rounded`) && !rule.selector.includes(`:not(.wr-${block}--rounded`)
      );
      const grounds = round.map(rule => declarations(rule.body).get(`--wr-${block}-bg`)).filter(Boolean);
      expect(grounds.length, block).toBeGreaterThan(0);
      for (const ground of grounds) expect([CARD, PAGE], block).toContain(ground);
    }
  });

  it('keeps the mark of a checkbox dark in a chosen row, where the words turn white', () => {
    const chosen = themeOf('.wr-table__tr--selected');
    expect(chosen.get('--wr-color-primary-ink')).toBe('var(--wr-color-primary-contrast)');
    const own = themed.find(
      rule =>
        !rule.media &&
        rule.selector.includes('.wr-table__tr--selected') &&
        rule.selector.includes('.wr-checkbox') &&
        declarations(rule.body).has('--wr-color-primary-ink')
    );
    expect(declarations(own?.body ?? '').get('--wr-color-primary-ink')).toMatch(PAIR);
  });

  it('cuts no arrow into the relief of a panel', () => {
    expect(root.get('--wr-overlay-arrow-display')).toBe('none');
  });

  it('fills the box of the current step to its pressed edge', () => {
    const stepper = themeOf('.wr-stepper');
    expect(stepper.get('--wr-stepper-indicator-border-width')).toBe('0px');
    expect(stepper.get('--wr-stepper-indicator-active-border-width')).toBe('0px');
  });

  it('places the light of the groove with the image, so the shade shows beside it', () => {
    const stepper = themeOf('.wr-stepper');
    expect(stepper.get('--wr-stepper-connector')).toBe('var(--wr-howlivan-lo)');
    expect(stepper.get('--wr-stepper-connector-image')).toContain('1px 1px / 100% 100% no-repeat');
  });

  it('draws a step that is not open yet as a dashed box with no relief', () => {
    const closed = themed.find(
      rule =>
        rule.selector.includes('.wr-stepper__header--reachable') && rule.selector.includes('.wr-stepper__indicator')
    );
    const set = declarations(closed?.body ?? '');
    expect(set.get('--wr-stepper-indicator-shadow')).toBe('none');
    expect(set.get('--wr-stepper-indicator-border-width')).toBe('1px');
    expect(set.get('--wr-stepper-indicator-border')).toBe('var(--wr-howlivan-line)');
  });

  it('puts no plate under the badge of the current row', () => {
    const row = themeOf('.wr-sidebar__row--active');
    expect(row.get('--wr-sidebar-badge-bg')).toBe('transparent');
    expect(row.get('--wr-sidebar-badge-hover-bg')).toBe('transparent');
    expect(themeOf('.wr-sidebar__row').get('--wr-sidebar-row-active-badge-bg')).toBe('transparent');
  });

  it('sinks a table and raises its head', () => {
    const table = themeOf('.wr-table');
    expect(table.get('--wr-table-bg')).toBe(CARD);
    expect(table.get('--wr-table-shadow')).toBe(SINK);
    expect(table.get('--wr-table-padding')).toBe('2px');
    expect(table.get('--wr-table-head-bg')).toBe(PAGE);
    expect(table.get('--wr-table-head-shadow')).toBe(RAISE);
  });

  it('makes a dialog and a window raised plates under a bar of two blues', () => {
    const dialog = themeOf('.wr-dialog-panel');
    expect(dialog.get('--wr-dialog-bg')).toBe(`${PAGE} padding-box`);
    expect(dialog.get('--wr-dialog-shadow')).toBe(RAISE);
    expect(dialog.get('--wr-dialog-title-bg')).toBe(`${BAR} 3px 3px/calc(100% - 6px) 1.625rem no-repeat`);
    expect(dialog.get('--wr-dialog-title-color')).toBe('#ffffff');
    expect(dialog.get('--wr-dialog-close-shadow')).toBe(RAISE);

    const win = themeOf('.wr-window');
    expect(win.get('--wr-window-shadow')).toBe(RAISE);
    expect(win.get('--wr-window-padding')).toBe('3px');
    expect(win.get('--wr-window-chrome-bg')).toBe(BAR);
    expect(win.get('--wr-window-chrome-height')).toBe('1.625rem');
    for (const blue of ['#0a1277', '#1b2688', '#1470b8', '#1d6ba8']) {
      expect(contrast('#ffffff', blue), blue).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('keeps the caption buttons grey plates when the window is not in front', () => {
    const plates = themed.find(
      rule => rule.selector.includes('.wr-window--inactive') && rule.selector.includes('.wr-window__chrome-action')
    );
    const set = declarations(plates?.body ?? '');
    expect(set.get('--wr-window-chrome-action-bg')).toBe(PAGE);
    expect(set.get('--wr-window-chrome-action-color')).toBe(INK);
    expect(set.get('--wr-window-chrome-action-shadow')).toBe(RAISE);
    expect(set.get('--wr-window-chrome-action-margin')).toBe('3px 0px');
    expect(plates?.selector).toContain(':not(.wr-window--os-macos)');
  });

  it('stands caption buttons 24px apart, and gives a finger 24px each way', () => {
    const plate = themed.find(rule => !rule.media && declarations(rule.body).has('--wr-window-chrome-action-width'));
    expect(declarations(plate?.body ?? '').get('--wr-window-chrome-action-width')).toBe('1.5rem');
    const touch = all.filter(rule => rule.media && rule.selector.includes('.wr-window'));
    const set = new Map(touch.flatMap(rule => [...declarations(rule.body)]));
    expect(parseFloat(set.get('--wr-window-action-size') ?? '') * 16).toBeGreaterThanOrEqual(24);
    expect(parseFloat(set.get('--wr-window-chrome-action-width') ?? '') * 16).toBeGreaterThanOrEqual(24);
  });

  it('presses the tab of the window in front into the taskbar', () => {
    const tab = themeOf('.wr-window-taskbar .wr-window-taskbar__tab');
    expect(tab.get('--wr-window-taskbar-tab-shadow')).toBe(RAISE);
    expect(tab.get('--wr-window-taskbar-tab-active-shadow')).toBe(PRESS);
    expect(tab.get('--wr-window-taskbar-tab-active-bg')).toBe(CHECK);
  });

  it('makes a tooltip a yellow note in both schemes', () => {
    const tip = themed.find(rule => declarations(rule.body).get('--wr-tooltip-bg') === '#ffffe1');
    expect(tip).toBeDefined();
    expect(declarations(tip?.body ?? '').get('--wr-tooltip-color')).toBe('#0c0c0c');
    expect(contrast('#0c0c0c', '#ffffe1')).toBeGreaterThanOrEqual(7);
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-howlivan-ink', '--wr-howlivan-page'],
      ['--wr-howlivan-ink', '--wr-howlivan-sunk'],
      ['--wr-howlivan-muted', '--wr-howlivan-page'],
      ['--wr-howlivan-muted', '--wr-howlivan-card'],
      ['--wr-howlivan-muted', '--wr-howlivan-sunk'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-howlivan-page'],
        [`--wr-color-${role}-ink`, '--wr-howlivan-card'],
        [`--wr-color-${role}-ink`, '--wr-howlivan-sunk'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-howlivan-ink`, `--wr-color-${role}-soft`],
        [`--wr-howlivan-muted`, `--wr-color-${role}-soft`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-dark`],
        [`--wr-color-${role}-contrast`, `--wr-color-${role}-darker`],
      ]),
    ];
    for (const [text, ground] of PAIRS) {
      const [textLight, textDark] = colours(text);
      const [groundLight, groundDark] = colours(ground);
      expect(contrast(textLight, groundLight), `${text} on ${ground}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(textDark, groundDark), `${text} on ${ground}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('gives every role every colour, and each a fill of its own', () => {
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

  it('keeps the focus ring, the main colour and the first chart colour at 3 to 1', () => {
    for (const name of ['--wr-howlivan-focus', '--wr-chart-1', '--wr-color-primary']) {
      const [light, dark] = colours(name);
      for (const ground of ['--wr-howlivan-page', '--wr-howlivan-card']) {
        const [groundLight, groundDark] = colours(ground);
        expect(contrast(light, groundLight), `${name} on ${ground}`).toBeGreaterThanOrEqual(3);
        expect(contrast(dark, groundDark), `${name} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
    expect(root.get('--wr-focus-ring-width')).toBe('2px');
    expect(root.get('--wr-focus-ring-offset')).toBe('2px');
    expect(root.get('--wr-howlivan-ring-focus')).toBe(`0 0 0 2px ${MAIN}`);
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
    expect(root.get('--wr-chart-1')).toBe('light-dark(#1944b0, #6c79f7)');
    expect(root.get('--wr-chart-7')).toBe('light-dark(#e762a4, #965581)');
    expect(root.has('--wr-chart-8')).toBe(false);
  });

  it('darkens the muted text and the words of a role under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    const muted = (set.get('--wr-howlivan-muted') ?? '').match(/#[0-9a-f]{6}/g) ?? [];
    expect(muted).toHaveLength(2);
    for (const ground of ['--wr-howlivan-page', '--wr-howlivan-card']) {
      const grounds = colours(ground);
      muted.forEach((ink, scheme) =>
        expect(contrast(ink, grounds[scheme]), `${ink} on ${ground}`).toBeGreaterThanOrEqual(7)
      );
    }

    // The words of a role on their own tint.
    for (const role of ROLES) {
      const inks = (set.get(`--wr-color-${role}-ink`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, role).toHaveLength(2);
      const grounds = colours(`--wr-color-${role}-soft`);
      inks.forEach((ink, scheme) => expect(contrast(ink, grounds[scheme]), `${role} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
