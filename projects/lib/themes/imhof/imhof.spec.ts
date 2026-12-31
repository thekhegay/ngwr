import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `imhof` theme and the hooks it was given, read from COMPILED CSS.
 *
 * A hook added for the theme defaults to what the component drew before, the
 * theme writes custom properties only and every one under the root attribute.
 */

/** entry, the hook, its default, then the property that reads it. */
const HOOKS: [entry: string, hook: string, value: string, property: string][] = [
  ['button', '--wr-btn-pressed-shadow', 'inset 0 0 0 1px var(--wr-btn-pressed-border)', 'box-shadow'],
  ['button', '--wr-btn-group-raised-shadow', 'none', 'box-shadow'],
  ['calendar', '--wr-calendar-selected-focus-color', 'var(--wr-calendar-accent-contrast)', 'outline-color'],
  ['card', '--wr-card-header-font-style', 'inherit', 'font-style'],
  ['dialog', '--wr-dialog-content-padding', 'initial', 'padding'],
  ['dialog', '--wr-dialog-footer-padding', 'initial', 'padding'],
  ['charts/bar-chart', '--wr-bar-chart-bar-image-position', '0% 0%', 'background-position'],
  ['charts/bar-chart', '--wr-bar-chart-bar-shadow', 'none', 'box-shadow'],
  ['empty', '--wr-empty-title-font-style', 'inherit', 'font-style'],
  ['page-header', '--wr-page-header-title-font-style', 'inherit', 'font-style'],
  ['result', '--wr-result-title-font-style', 'inherit', 'font-style'],
  ['stepper', '--wr-stepper-connector-image', 'none', 'background'],
  ['typography', '--wr-typography-font-style', 'inherit', 'font-style'],
  ['typography', '--wr-typeset-headings-font-style', 'inherit', 'font-style'],
];

/** WCAG relative luminance of `#rrggbb`. */
function luminance(hex: string): number {
  const channel = (at: number): number => {
    const value = parseInt(hex.slice(at, at + 2), 16) / 255;
    return value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** The layers of a shadow: split at the commas outside any bracket. */
function layers(value: string): string[] {
  const out: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < value.length; at++) {
    if (value[at] === '(') depth++;
    if (value[at] === ')') depth--;
    if (value[at] === ',' && depth === 0) {
      out.push(value.slice(from, at).trim());
      from = at + 1;
    }
  }
  return [...out, value.slice(from).trim()];
}

function contrast(a: string, b: string): number {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

/** What a reader marks as strong is the one bold thing. */
const STRONG = '--wr-editor-content-strong-font-weight';

describe('imhof hooks', { timeout: COMPILE_TIMEOUT }, () => {
  it.each(HOOKS)('%s declares %s as %s', (entry, hook, value) => {
    const declaring = sheet(entry).filter(rule => !rule.media && declarations(rule.body).has(hook));
    expect(declaring.length).toBeGreaterThan(0);
    for (const rule of declaring) expect(declarations(rule.body).get(hook), rule.selector).toBe(value);
  });

  it.each(HOOKS)('%s reads %s', (entry, hook, _value, property) => {
    const readers = sheet(entry).filter(rule => declarations(rule.body).get(property)?.startsWith(`var(${hook}`));
    expect(readers.length).toBeGreaterThan(0);
  });
});

describe('imhof theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('imhof');

  const PAGE = 'var(--wr-imhof-page)';
  const CARD = 'var(--wr-imhof-card)';
  const SIDE = 'var(--wr-imhof-side)';
  const INK = 'var(--wr-imhof-ink)';
  const MAIN = 'var(--wr-color-primary)';
  const SOFT = 'var(--wr-color-primary-soft)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = PAIR.exec(value);
    expect(pair, name).not.toBeNull();
    return [pair?.[1] ?? '', pair?.[2] ?? ''];
  };

  /** Every value the theme gives `hook`, on any element and in any state. */
  const given = (hook: string): string[] =>
    themed.flatMap(rule => {
      const value = declarations(rule.body).get(hook);
      return value === undefined ? [] : [value];
    });

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/imhof']).toEqual({ sass: './themes/imhof/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-imhof', '1']]);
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
    expect(root.get('--wr-imhof-page')).toBe('light-dark(#f7f6ec, #171b1a)');
    expect(root.get('--wr-imhof-card')).toBe('light-dark(#fdfcf5, #1f2524)');
    expect(root.get('--wr-imhof-ink')).toBe('light-dark(#232a2c, #eceadd)');
    expect(root.get('--wr-imhof-line')).toBe('light-dark(#9a8c6c, #867f66)');
    expect(root.get('--wr-imhof-side')).toBe('light-dark(#dfe7cc, #26332b)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#0f6690, #6fb6d6)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#b5371f, #f0907a)');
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
        if (property.startsWith('--wr-imhof-')) known.add(property);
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

  it('ships no font, names two faces and has one weight', () => {
    expect(root.get('--wr-font-family-base')).toBe("'PT Sans', 'Trebuchet MS', 'Segoe UI', sans-serif");
    expect(root.get('--wr-imhof-serif')).toBe("baskerville, 'Book Antiqua', georgia, serif");
    for (const step of ['medium', 'semibold', 'bold', 'extrabold']) {
      expect(root.get(`--wr-font-weight-${step}`), step).toBe('400');
    }
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (/-(font-)?weight$/.test(property))
          expect(value, `${rule.selector} ${property}`).toBe(property === STRONG ? '700' : '400');
        if (property.endsWith('-font-family') && property !== '--wr-font-family-base') {
          expect(value, `${rule.selector} ${property}`).toBe('var(--wr-imhof-serif)');
        }
      }
    }
    // `rules()` drops every at-rule, so this reads the sheet itself.
    const css = compileSass("@use 'themes/imhof';");
    expect(css).not.toContain('@font-face');
    expect(css).not.toContain('url(');
  });

  it('sets headings in the italic of the second face, and numbers upright', () => {
    const ITALIC = [
      '--wr-typography-font-style',
      '--wr-typeset-headings-font-style',
      '--wr-card-header-font-style',
      '--wr-page-header-title-font-style',
      '--wr-result-title-font-style',
      '--wr-empty-title-font-style',
      '--wr-dialog-title-font-style',
      '--wr-drawer-title-font-style',
      '--wr-alert-title-font-style',
      '--wr-calendar-label-font-style',
      '--wr-table-head-font-style',
      '--wr-tabs-font-style',
    ];
    for (const hook of ITALIC) {
      expect(given(hook), hook).toContain('italic');
      expect(
        given(hook.replace('-font-style', '-font-family').replace('--wr-tabs-', '--wr-tabs-tab-')),
        hook
      ).toContain('var(--wr-imhof-serif)');
    }
    for (let level = 1; level <= 6; level++) {
      const heading = themeOf(`.wr-typography.wr-typography--h${level}`);
      expect(heading.get('--wr-typography-font-weight'), `h${level}`).toBe('400');
      expect(heading.get('--wr-typography-font-style'), `h${level}`).toBe('italic');
    }
    // A number takes the face and stays upright: no part that prints one has a style.
    for (const hook of [
      '--wr-statistic-value-font-family',
      '--wr-donut-chart-center-value-font-family',
      '--wr-gauge-font-family',
      '--wr-knob-font-family',
      '--wr-bar-chart-value-font-family',
      '--wr-input-otp-cell-font-family',
    ]) {
      expect(given(hook), hook).toContain('var(--wr-imhof-serif)');
    }
    const styled = themed
      .flatMap(rule => [...declarations(rule.body).keys()])
      .filter(name => name.endsWith('-font-style'));
    expect([...new Set(styled)].sort()).toEqual([...ITALIC, '--wr-tabs-active-font-style'].sort());
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'imhof', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Eduard Imhof');
    expect(source.match(/eduard/gi)).toHaveLength(1);
  });

  it('casts no shadow, blurs nothing and writes no bare zero', () => {
    for (const step of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${step}`), step).toBe('none');
    }
    expect(root.get('--wr-corner-shape')).toBe('round');
    expect(root.get('--wr-corner-scale')).toBe('1');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
        // A shadow is a line: a spread, or one side of the box. No blur.
        if (property.includes('shadow') && value !== 'none' && !value.startsWith('var(')) {
          for (const layer of layers(value)) {
            expect(layer, `${rule.selector} ${property}`).toMatch(/^(inset )?0 (0 0 \d+px|-1px 0 0) /);
          }
        }
      }
    }
  });

  it('puts a gradient only where a background reads it', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!value.includes('gradient(') || property.startsWith('--wr-imhof-')) continue;
        expect(property, rule.selector).toMatch(/-(bg|image|dot)$/);
      }
    }
    expect(given('--wr-calendar-accent').join(' ')).not.toContain('gradient');
    // `light-dark()` takes colours: it stands inside a gradient's stops.
    for (const rule of themed) {
      for (const value of declarations(rule.body).values()) expect(value).not.toMatch(/light-dark\([^)]*gradient/);
    }
  });

  it('draws one contour under the pointer and two under a press, over the fill the button has now', () => {
    const ONE = 'inset 0 0 0 2px var(--wr-btn-bg), inset 0 0 0 3px var(--wr-imhof-contour)';
    const TWO = `${ONE}, inset 0 0 0 5px var(--wr-btn-bg), inset 0 0 0 6px var(--wr-imhof-contour)`;
    const plain = themed.filter(rule => /\.wr-btn:not\([^{]*\):(hover|active)$/.test(rule.selector));
    const shadows = plain.map(rule => declarations(rule.body).get('--wr-btn-shadow'));
    expect(shadows).toContain(ONE);
    expect(shadows).toContain(TWO);
    // The keyboard keeps them: the ring is an outline.
    expect(themeOf('.wr-btn').get('--wr-btn-focus-shadow')).toBe('var(--wr-btn-shadow)');
    expect(themeOf('.wr-btn').get('--wr-imhof-contour')).toBe('var(--wr-imhof-line)');
    expect(themeOf('.wr-btn-group > .wr-btn').get('--wr-btn-group-raised-shadow')).toBe('var(--wr-btn-shadow)');
    for (const role of ROLES) {
      const filled = themed.find(
        rule =>
          rule.selector.includes(`.wr-btn--${role}`) &&
          declarations(rule.body).get('--wr-btn-bg') === `var(--wr-color-${role})`
      );
      expect(declarations(filled?.body ?? '').get('--wr-imhof-contour'), role).toBe(
        `color-mix(in srgb, var(--wr-color-${role}-contrast) 62%, var(--wr-color-${role}))`
      );
      // The fill stays: no rule of a button moves it to a deeper step.
      for (const rule of themed) {
        if (!rule.selector.includes('.wr-btn')) continue;
        expect(declarations(rule.body).get('--wr-btn-bg') ?? '', rule.selector).not.toMatch(/-dark(er)?\)/);
      }
    }
    // A button that is off has none.
    const off = themed.find(rule =>
      rule.selector.endsWith('.wr-btn:is(:is([disabled], :disabled, .wr-btn--aria-disabled):not(.wr-btn--loading))')
    );
    expect(declarations(off?.body ?? '').get('--wr-btn-shadow')).toBe('none');
  });

  it('keeps one contour on the current page, the current row and a toggle that is on', () => {
    const current = themed.find(
      rule => rule.selector.includes('[aria-current=page]') || rule.selector.includes("[aria-current='page']")
    );
    expect(declarations(current?.body ?? '').get('--wr-btn-shadow')).toBe(
      'inset 0 0 0 2px var(--wr-btn-bg), inset 0 0 0 3px var(--wr-imhof-contour)'
    );
    expect(themeOf('.wr-sidebar__row').get('--wr-sidebar-row-active-shadow')).toMatch(
      /^inset 0 0 0 2px var\(--wr-color-primary\), inset 0 0 0 3px color-mix/
    );
    expect(themeOf('.wr-btn').get('--wr-btn-pressed-shadow')).toBe(`inset 0 0 0 2px ${CARD}, inset 0 0 0 3px ${INK}`);
  });

  it('frames a window twice: a line of ink, a gap of paper and a line outside', () => {
    const FRAME = `0 0 0 3px ${CARD}, 0 0 0 4px ${INK}`;
    expect(themeOf('.wr-dialog-panel').get('--wr-dialog-shadow')).toBe(FRAME);
    expect(themeOf('.wr-dialog-panel').get('--wr-dialog-panel-border')).toBe(INK);
    expect(themeOf('.wr-dialog-panel').get('--wr-corners')).toBe('0px');
    expect(themeOf('.wr-drawer__panel').get('--wr-drawer-shadow')).toBe(FRAME);
    expect(themeOf('.wr-window').get('--wr-window-shadow')).toBe(FRAME);
    expect(themeOf('.wr-window--maximized').get('--wr-window-shadow')).toBe('none');
  });

  it('closes the gap between the title, the text and the buttons of a dialog, and only between neighbours', () => {
    expect(themeOf('.wr-dialog__title:has(+ .wr-dialog__content)').get('--wr-dialog-title-padding')).toBe(
      'var(--wr-dialog-padding-y) var(--wr-dialog-padding-x) 0px'
    );
    const text = themeOf('.wr-dialog__content');
    expect(text.get('--wr-imhof-gap-above')).toBe('var(--wr-dialog-padding-y)');
    expect(text.get('--wr-imhof-gap-below')).toBe('var(--wr-dialog-padding-y)');
    expect(themeOf('.wr-dialog__title + .wr-dialog__content').get('--wr-imhof-gap-above')).toBe('0.625rem');
    expect(themeOf('.wr-dialog__content:has(+ .wr-dialog__footer)').get('--wr-imhof-gap-below')).toBe('0px');
    expect(themeOf('.wr-dialog__content + .wr-dialog__footer').get('--wr-dialog-footer-padding')).toBe(
      '1.375rem var(--wr-dialog-padding-x) var(--wr-dialog-padding-y)'
    );
    // A length in rem would reach a smaller prefix and lift the row.
    expect(themeOf('.wr-statistic').get('--wr-statistic-value-line-height')).toBe('1.29');
  });

  it('draws the chosen day as a peak, inwards, and keeps the accent a colour', () => {
    const chosen = themeOf('.wr-calendar').get('--wr-calendar-selected-bg') ?? '';
    expect(chosen.match(/radial-gradient\(/g)).toHaveLength(1);
    expect(chosen.startsWith('radial-gradient(circle, ')).toBe(true);
    // The top, then two lines, and nothing past its reach.
    expect(chosen.match(/var\(--wr-color-primary\)/g)?.length).toBeGreaterThanOrEqual(5);
    expect(chosen.endsWith('transparent var(--wr-imhof-peak))')).toBe(true);
    expect(given('--wr-calendar-selected-shadow').every(value => value.startsWith('inset '))).toBe(true);
    const pointed = themeOf('.wr-calendar .wr-calendar__day').get('--wr-calendar-hover-bg') ?? '';
    expect(pointed).toContain('var(--wr-imhof-line)');
    expect(themeOf('.wr-calendar').get('--wr-calendar-accent')).toBe(MAIN);
    expect(themeOf('.wr-calendar .wr-calendar__chip').get('--wr-calendar-selected-bg')).toBe(MAIN);
    // The ring of the keyboard round a chosen day stands on paper.
    expect(themeOf('.wr-calendar .wr-calendar__day').get('--wr-calendar-selected-focus-color')).toBe(
      'var(--wr-imhof-focus)'
    );
  });

  it('tints a standing bar as relief: six even steps over the plot, not over the bar', () => {
    const bar = themed.find(rule => declarations(rule.body).has('--wr-bar-chart-bar-image'));
    expect(bar?.selector).toBe(
      `${SCOPE} .wr-bar-chart:not(.wr-bar-chart--horizontal) .wr-bar-chart__bar:not(.wr-bar-chart__bar--below)`
    );
    const set = declarations(bar?.body ?? '');
    const image = set.get('--wr-bar-chart-bar-image') ?? '';
    expect(image.match(/light-dark\(/g)).toHaveLength(6);
    expect(image).toContain('light-dark(#b1cda0, #48644c) 50% 58.3333333333%');
    expect(image).toContain('light-dark(#fbf7f1, #d5dad9) 91.6666666667% 100%');
    expect(set.get('--wr-bar-chart-bar-image-size')).toBe('100% calc(200% / (1 - var(--wr-bar-chart-zero, 0)))');
    expect(set.get('--wr-bar-chart-bar-image-position')).toContain('var(--wr-bar-chart-start, 0)');
    expect(set.get('--wr-bar-chart-bar-shadow')).toBe(
      'inset 0 -1px 0 0 var(--wr-imhof-ink), inset 0 0 0 1px var(--wr-imhof-line)'
    );
  });

  it('dashes the way ahead of a step and rules a table twice at the top', () => {
    const stepper = themeOf('.wr-stepper');
    expect(stepper.get('--wr-stepper-connector')).toBe('transparent');
    expect(stepper.get('--wr-stepper-connector-image')).toContain('repeating-linear-gradient(45deg');
    const table = themeOf('.wr-table');
    expect(table.get('--wr-table-frame-color')).toBe(INK);
    expect(table.get('--wr-table-frame-inline-width')).toBe('0px');
    expect(table.get('--wr-table-head-image')).toBe(
      `linear-gradient(to bottom, transparent 1px, ${INK} 1px 2px, transparent 2px)`
    );
  });

  it('keeps a state under the pointer', () => {
    const row = themeOf('.wr-sidebar__row--active');
    expect(row.get('--wr-sidebar-row-hover-bg')).toBe(MAIN);
    expect(row.get('--wr-sidebar-badge-hover-bg')).toBe('transparent');
    expect(themeOf('.wr-sidebar__row').get('--wr-sidebar-row-active-badge-bg')).toBe('transparent');
    expect(themeOf('.wr-list__item--selected').get('--wr-list-hover-bg')).toBe(SOFT);
    expect(themeOf('.wr-table').get('--wr-table-row-selected')).toBe(SOFT);
    for (const role of ROLES) {
      const pointed = themed.filter(
        rule =>
          rule.selector.includes(`.wr-btn:is(.wr-btn--${role}, [color=${role}])`) &&
          rule.selector.endsWith(':is(:hover, :active)')
      );
      // Filled, outlined and quiet.
      expect(pointed, role).toHaveLength(3);
      const [filled, outlined] = pointed.map(rule => declarations(rule.body));
      expect(filled.get('--wr-btn-bg'), role).toBe(`var(--wr-color-${role})`);
      expect(filled.get('--wr-btn-color'), role).toBe(`var(--wr-color-${role}-contrast)`);
      expect(outlined.get('--wr-btn-color'), role).toBe(`var(--wr-color-${role}-ink)`);
      expect(outlined.get('--wr-btn-bg'), role).toBe(CARD);
    }
  });

  it('makes the sidebar a slope of green, and keeps what stands on it readable', () => {
    expect(themeOf('.wr-sidebar').get('--wr-sidebar-bg')).toBe(SIDE);
    const [sideLight, sideDark] = colours('--wr-imhof-side');
    for (const name of ['--wr-imhof-ink', '--wr-imhof-muted', '--wr-imhof-focus', '--wr-color-primary']) {
      const [light, dark] = colours(name);
      expect(contrast(light, sideLight), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(dark, sideDark), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('makes info violet, never blue', () => {
    for (const hex of colours('--wr-color-info')) {
      const [red, green, blue] = [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16));
      expect(red, hex).toBeGreaterThan(green);
      expect(blue, hex).toBeGreaterThan(red);
    }
    for (const rule of themed) {
      if (!rule.selector.includes('info') || rule.selector.includes('primary')) continue;
      for (const value of declarations(rule.body).values()) expect(value, rule.selector).not.toContain('primary');
    }
  });

  it('turns a toast and a tooltip into plates of the night, with every token changed over', () => {
    const plateRule = themed.find(rule => rule.selector.includes('.wr-toast') && rule.selector.includes('.wr-tooltip'));
    const plate = declarations(plateRule?.body ?? '');
    expect(plateRule?.selector).toContain('.wr-tooltip:not(.wr-chart-tooltip)');
    expect(plate.get('--wr-imhof-page')).toBe('light-dark(#232a2c, #eceadd)');
    expect(plate.get('--wr-imhof-ink')).toBe('light-dark(#f7f6ec, #171b1a)');
    for (const name of root.keys()) {
      if (!/^--wr-(color-|border-(subtle|base|strong)|imhof-(muted|sunk|hair|line|focus|card))/.test(name)) continue;
      if (name === '--wr-color-overlay') continue;
      expect(plate.has(name), name).toBe(true);
    }
    for (const name of ['--wr-imhof-muted', '--wr-imhof-focus', ...ROLES.map(role => `--wr-color-${role}-ink`)]) {
      const pair = PAIR.exec(plate.get(name) ?? '');
      expect(pair, name).not.toBeNull();
      expect(contrast(pair?.[1] ?? '', '#232a2c'), `${name}, light`).toBeGreaterThanOrEqual(4.5);
      expect(contrast(pair?.[2] ?? '', '#eceadd'), `${name}, dark`).toBeGreaterThanOrEqual(4.5);
    }
    expect(themeOf('.wr-toast').get('--wr-toast-bg')).toBe(PAGE);
    expect(themeOf('.wr-chart-tooltip').get('--wr-tooltip-bg')).toBe(CARD);
  });

  it('keeps every pair of text and ground readable, light and dark', () => {
    const PAIRS: [text: string, ground: string][] = [
      ['--wr-imhof-ink', '--wr-imhof-page'],
      ['--wr-imhof-ink', '--wr-imhof-sunk'],
      ['--wr-imhof-muted', '--wr-imhof-page'],
      ['--wr-imhof-muted', '--wr-imhof-card'],
      ['--wr-imhof-muted', '--wr-imhof-sunk'],
      ...ROLES.flatMap((role): [string, string][] => [
        [`--wr-color-${role}-ink`, '--wr-imhof-page'],
        [`--wr-color-${role}-ink`, '--wr-imhof-sunk'],
        [`--wr-color-${role}-ink`, `--wr-color-${role}-soft`],
        [`--wr-imhof-ink`, `--wr-color-${role}-soft`],
        [`--wr-imhof-muted`, `--wr-color-${role}-soft`],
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
    for (const name of ['--wr-imhof-focus', '--wr-chart-1', '--wr-color-primary']) {
      const [light, dark] = colours(name);
      expect(contrast(light, '#f7f6ec'), name).toBeGreaterThanOrEqual(3);
      expect(contrast(dark, '#171b1a'), name).toBeGreaterThanOrEqual(3);
    }
    expect(root.get('--wr-focus-ring-width')).toBe('2px');
    expect(root.get('--wr-focus-ring-offset')).toBe('3px');
  });

  it('names seven chart colours', () => {
    const seen = new Set<string>();
    for (let index = 1; index <= 7; index++) seen.add(colours(`--wr-chart-${index}`).join(' '));
    expect(seen.size).toBe(7);
    expect(root.get('--wr-chart-1')).toBe('light-dark(#0a6994, #2e84ae)');
    expect(root.get('--wr-chart-7')).toBe('light-dark(#9b7ac4, #9f89d7)');
    expect(root.has('--wr-chart-8')).toBe(false);
  });

  it('keeps a table opaque, on the page and on paper', () => {
    expect(themeOf('.wr-table').get('--wr-table-bg')).toBe(PAGE);
    const onPaper = themed.find(rule => rule.selector.includes('.wr-card') && rule.selector.endsWith('.wr-table'));
    expect(declarations(onPaper?.body ?? '').get('--wr-table-bg')).toBe(CARD);
  });

  it('darkens the lines, the muted text and the words of a role under prefers-contrast: more', () => {
    const more = all.filter(rule => rule.media && rule.selector === SCOPE);
    const set = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) set.set(property, value);
    expect(set.get('--wr-imhof-hair')).toBe('light-dark(#7d7e76, #7c817a)');
    expect(set.get('--wr-imhof-muted')).toBe('light-dark(#454d4b, #bec4ba)');
    expect(set.get('--wr-imhof-line')).toBe('light-dark(#6c6754, #a19c86)');
    expect(contrast('#7d7e76', '#f7f6ec')).toBeGreaterThanOrEqual(3);
    expect(contrast('#7c817a', '#171b1a')).toBeGreaterThanOrEqual(3);
    expect(contrast('#454d4b', '#eceadb')).toBeGreaterThanOrEqual(7);
    expect(contrast('#bec4ba', '#2b3331')).toBeGreaterThanOrEqual(7);

    // The words of a role on their own tint.
    for (const role of ROLES) {
      const inks = (set.get(`--wr-color-${role}-ink`) ?? '').match(/#[0-9a-f]{6}/g) ?? [];
      expect(inks, role).toHaveLength(2);
      const grounds = colours(`--wr-color-${role}-soft`);
      inks.forEach((ink, scheme) => expect(contrast(ink, grounds[scheme]), `${role} ${ink}`).toBeGreaterThanOrEqual(7));
    }
  });
});
