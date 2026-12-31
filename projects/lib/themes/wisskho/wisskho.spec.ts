import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `wisskho` theme, read from COMPILED CSS. It brings the hooks of a plate
 * under the value of a statistic and the width of a cell of a code, each
 * drawing nothing new by default.
 */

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

/** `top` laid over `under` at `share`, as `color-mix(in srgb, …)` does. */
function mix(top: string, under: string, share: number): string {
  const part = (at: number): string => {
    const value = Math.round(
      parseInt(top.slice(at, at + 2), 16) * share + parseInt(under.slice(at, at + 2), 16) * (1 - share)
    );
    return value.toString(16).padStart(2, '0');
  };
  return `#${part(1)}${part(3)}${part(5)}`;
}

describe('wisskho theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('wisskho');

  const INK = 'var(--wr-wisskho-ink)';
  const LINE = 'var(--wr-wisskho-line)';
  const HAIR = 'var(--wr-wisskho-hair)';
  const FOCUS = 'var(--wr-wisskho-focus)';
  const EDGE = 'var(--wr-wisskho-edge)';
  const MAIN = 'var(--wr-color-primary)';
  const ON_MAIN = 'var(--wr-color-primary-contrast)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;
  const FLAP = ['#1b1b1b', '#303030'];
  const ON_FLAP = '#f6f6f0';
  const YELLOW = '#ffd200';
  const SLIT =
    'linear-gradient(transparent calc(50% - 1px), var(--wr-wisskho-slit) 0 calc(50% + 1px), transparent 0), ' +
    'var(--wr-wisskho-flap)';
  const FLAPS =
    ':is(.wr-toast, .wr-tooltip:not(.wr-chart-tooltip), .wr-alert.wr-alert--offline, .wr-tabs__strip, ' +
    '.wr-dialog__title, .wr-statistic__value, .wr-window__chrome)';

  /** A root value down to its colours: `[light, dark]`. */
  const colours = (name: string): [string, string] => {
    let value = root.get(name) ?? '';
    for (let hop = 0; hop < 4 && value.startsWith('var('); hop++) value = root.get(value.slice(4, -1)) ?? '';
    const pair = PAIR.exec(value);
    expect(pair, name).not.toBeNull();
    return [pair?.[1] ?? '', pair?.[2] ?? ''];
  };

  /** Every scoped rule, in an at-rule or not, whose selector holds `part` and that sets `hook`. */
  const setting = (part: string, hook: string): Map<string, string>[] =>
    themed.flatMap(rule => {
      const set = declarations(rule.body);
      return rule.selector.includes(part) && set.has(hook) ? [set] : [];
    });

  /** What the theme sets on `selector`, outside any at-rule. */
  const region = (selector: string): Map<string, string> =>
    new Map<string, string>(
      themed
        .filter(rule => !rule.media && rule.selector === `${SCOPE} ${selector}`)
        .flatMap(rule => [...declarations(rule.body)])
    );

  const flap = region(FLAPS);
  const side = region('.wr-sidebar');

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/wisskho']).toEqual({ sass: './themes/wisskho/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-wisskho', '1']]);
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
    expect(root.get('--wr-wisskho-page')).toBe('light-dark(#f2f2ee, #121212)');
    expect(root.get('--wr-wisskho-card')).toBe('light-dark(#ffffff, #1d1d1d)');
    expect(root.get('--wr-wisskho-sunk')).toBe('light-dark(#e6e6df, #2a2a2a)');
    expect(root.get('--wr-wisskho-ink')).toBe('light-dark(#111111, #f6f6f0)');
    expect(root.get('--wr-wisskho-muted')).toBe('light-dark(#55554f, #b1b1a8)');
    expect(root.get('--wr-wisskho-line')).toBe('light-dark(#111111, #8a8a82)');
    expect(root.get('--wr-wisskho-hair')).toBe('light-dark(#d2d2ca, #353532)');
    expect(root.get('--wr-wisskho-focus')).toBe('light-dark(#1d4f91, #8cbaf2)');
    expect(root.get('--wr-wisskho-flap')).toBe(`light-dark(${FLAP[0]}, ${FLAP[1]})`);
    expect(root.get('--wr-wisskho-slit')).toBe('light-dark(#000000, #161616)');
    expect(root.get('--wr-color-primary')).toBe(`light-dark(${YELLOW}, ${YELLOW})`);
    expect(root.get('--wr-color-danger')).toBe('light-dark(#b3141c, #ff8078)');
    expect(root.get('--wr-color-warning')).toBe('light-dark(#f7931e, #ffab45)');
    expect(root.get('--wr-color-success')).toBe('light-dark(#00754a, #5ccb8b)');
    expect(root.get('--wr-color-info')).toBe('light-dark(#1d4f91, #8cbaf2)');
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
        if (property.startsWith('--wr-wisskho-')) known.add(property);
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

  it('ships no font and names faces a system carries', () => {
    const source = readFileSync(join(LIB, 'themes', 'wisskho', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("'Helvetica Neue', helvetica, 'Segoe UI', arial, sans-serif");
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'wisskho', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Benno Wissing and Kho Liang Ie');
    expect(source.match(/wissing/gi)).toHaveLength(1);
    expect(source.match(/\bkho\b/gi)).toHaveLength(1);
  });

  it('writes no bare zero and blurs nothing', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
      }
    }
  });

  it('casts no shadow and keeps corners square or nearly so', () => {
    for (const name of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${name}`), name).toBe('none');
    }
    for (const name of ['sm', 'base', 'lg']) expect(root.get(`--wr-border-radius-${name}`), name).toBe('2px');
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        // The handle of a dial is round, sized from the arc the component writes.
        if (!property.endsWith('-radius') || property === '--wr-knob-handle-radius') continue;
        expect(value, `${rule.selector} ${property}`).toMatch(/^(0px|2px|3px)$/);
      }
    }
  });

  it.each(ROLES)('keeps the label of %s readable on its fill, at rest, hovered and pressed', role => {
    const on = colours(`--wr-color-${role}-contrast`);
    for (const step of ['', '-dark', '-darker']) {
      const fill = colours(`--wr-color-${role}${step}`);
      for (const scheme of [0, 1]) {
        expect(contrast(on[scheme], fill[scheme]), `${role}${step} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(ROLES)('keeps the word of an outlined %s button readable under a press', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    const soft = colours(`--wr-color-${role}-soft`);
    const page = colours('--wr-wisskho-page');
    expect(contrast(ink[0], mix(ink[0], soft[0], 0.1))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink[1], mix(page[1], soft[1], 0.4))).toBeGreaterThanOrEqual(4.5);
    const pressed = setting(`.wr-btn--${role}`, '--wr-btn-bg').map(set => set.get('--wr-btn-bg') ?? '');
    expect(pressed).toContain(
      `light-dark(color-mix(in srgb, var(--wr-color-${role}-ink) 10%, var(--wr-color-${role}-soft)), ` +
        `color-mix(in srgb, var(--wr-wisskho-page) 40%, var(--wr-color-${role}-soft)))`
    );
  });

  it.each(ROLES)('keeps the word of a quiet %s button readable under the pointer and a press', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of ['--wr-wisskho-sunk', '--wr-wisskho-hair']) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(ROLES)('keeps the ink of %s readable on the page, a card, what is sunk and its tint', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of ['--wr-wisskho-page', '--wr-wisskho-card', '--wr-wisskho-sunk', `--wr-color-${role}-soft`]) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text and muted text readable on every ground', () => {
    for (const text of ['--wr-wisskho-ink', '--wr-wisskho-muted']) {
      const ink = colours(text);
      for (const ground of ['--wr-wisskho-page', '--wr-wisskho-card', '--wr-wisskho-sunk']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(ink[scheme], under[scheme]), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  describe('yellow', () => {
    it('is the main colour in both schemes, and never the colour of a word in the light one', () => {
      expect(colours('--wr-color-primary')).toEqual([YELLOW, YELLOW]);
      expect(colours('--wr-color-primary-ink')).toEqual(['#111111', YELLOW]);
      // On the page of the light scheme yellow is not told from its ground.
      expect(contrast(YELLOW, colours('--wr-wisskho-card')[0])).toBeLessThan(3);
    });

    it('stands in a black line in the light scheme, and in none in the dark one', () => {
      expect(root.get('--wr-wisskho-edge')).toBe('light-dark(#111111, transparent)');
      expect(contrast('#111111', YELLOW)).toBeGreaterThanOrEqual(3);
      expect(themeOf('.wr-btn').get('--wr-btn-border-width')).toBe('2px');
      const filled = setting('.wr-btn--primary', '--wr-btn-border').map(set => set.get('--wr-btn-border'));
      expect(filled).toContain(EDGE);
    });

    it.each([
      ['a checked box', '.wr-checkbox:is(.wr-checkbox--checked, .wr-checkbox--indeterminate)', '--wr-checkbox-border'],
      ['a chosen radio', '.wr-radio.wr-radio--checked', '--wr-radio-border'],
    ])('keeps the line round %s', (_, selector, hook) => {
      expect(themeOf(selector).get(hook)).toBe(`var(--wr-wisskho-box-edge, ${EDGE})`);
    });

    it('keeps the line round a switch that is on, a chosen day, the current page and a main tag', () => {
      expect(themeOf('.wr-switch.wr-switch--checked').get('--wr-switch-track-border')).toBe(EDGE);
      expect(themeOf('.wr-calendar').get('--wr-calendar-selected-shadow')).toBe(`inset 0 0 0 2px ${EDGE}`);
      const page = setting('[aria-current=page]', '--wr-btn-border').map(set => set.get('--wr-btn-border'));
      expect(page).toEqual([EDGE, EDGE, EDGE]);
      const tag = themed.filter(
        rule => rule.selector.includes('.wr-tag--primary') && declarations(rule.body).get('--wr-tag-border') === EDGE
      );
      expect(tag).toHaveLength(1);
      // An outlined tag and one with no fill are not yellow plates.
      expect(tag[0].selector).toContain(':not(.wr-tag--outlined');
    });

    it('keeps the line round a yellow bar of a chart, a floating button and a button on a picture', () => {
      expect(themeOf('.wr-bar-chart__bar[style*="--wr-color-primary)"]').get('--wr-bar-chart-bar-shadow')).toBe(
        `inset 0 0 0 2px ${EDGE}`
      );
      expect(themeOf('.wr-speed-dial').get('--wr-speed-dial-shadow')).toBe(`inset 0 0 0 2px ${EDGE}`);
      expect(themeOf('.wr-back-top').get('--wr-back-top-shadow')).toBe(`inset 0 0 0 2px ${EDGE}`);
      const live = themeOf('.wr-carousel__nav:hover:not([aria-disabled=true])');
      // Black inside, and 1px of white round it for a dark picture.
      expect(live.get('--wr-carousel-nav-shadow')).toBe('inset 0 0 0 2px #111111, 0 0 0 1px #ffffff');
    });

    it('is the row under the pointer of a menu, and a removal is red with a white word', () => {
      // The fill is drawn 2px inside a ground that is black in light and the fill in dark.
      const plate = `linear-gradient(${MAIN}, ${MAIN}) center/calc(100% - 4px) calc(100% - 4px) no-repeat, light-dark(#111111, ${MAIN})`;
      const item = themeOf('.wr-dropdown-item');
      expect(item.get('--wr-dropdown-item-bg-hover')).toBe(plate);
      const live = themeOf('.wr-dropdown-item:is(:hover, :focus-visible):not(.wr-dropdown-item--disabled)');
      expect(live.get('--wr-dropdown-item-color')).toBe(ON_MAIN);
      const removal = themeOf('.wr-dropdown-item.wr-dropdown-item--danger:not(.wr-dropdown-item--disabled)');
      expect(removal.get('--wr-dropdown-item-bg-hover')).toBe('#b3141c');
      expect(contrast('#ffffff', '#b3141c')).toBeGreaterThanOrEqual(4.5);
      expect(themeOf('.wr-context-menu-item').get('--wr-context-menu-item-hover-bg')).toBe(plate);
      expect(themeOf('.wr-dropdown-menu').get('--wr-dropdown-padding')).toBe('0px');
    });
  });

  describe('a flap', () => {
    it('is dark in both schemes, with a slit across its middle', () => {
      expect(flap.get('--wr-wisskho-page')).toBe('var(--wr-wisskho-flap)');
      expect(flap.get('--wr-wisskho-ink')).toBe(ON_FLAP);
      for (const tone of FLAP) expect(contrast(ON_FLAP, tone)).toBeGreaterThanOrEqual(7);
      expect(themeOf('.wr-statistic').get('--wr-statistic-value-bg')).toBe(SLIT);
    });

    it('hugs the value of a statistic, prefix and suffix with it', () => {
      const statistic = themeOf('.wr-statistic');
      expect(statistic.get('--wr-statistic-value-align')).toBe('flex-start');
      expect(statistic.get('--wr-statistic-value-padding')).toBe('0px 0.75rem');
      expect(statistic.get('--wr-statistic-value-radius')).toBe('3px');
      expect(statistic.get('--wr-statistic-value-color')).toBe(ON_FLAP);
      expect(statistic.get('--wr-statistic-value-font-size')).toBe('1.6875rem');
      expect(statistic.get('--wr-statistic-value-line-height')).toBe('2.625rem');
      expect(themeOf('.wr-statistic__value').get('--wr-statistic-affix-color')).toBe(INK);
    });

    it('is a cell of a code that holds a figure, and an empty one is a field', () => {
      const cells = themed.filter(rule => declarations(rule.body).get('--wr-input-otp-bg') === SLIT);
      expect(cells).toHaveLength(1);
      expect(cells[0].selector).toContain(':not(:placeholder-shown, :focus, :disabled, [readonly])');
      // An empty placeholder never shows: every cell of such a code is a flap.
      expect(cells[0].selector).toContain('[placeholder=""]:not(:disabled, [readonly])');
      const set = declarations(cells[0].body);
      expect(set.get('--wr-input-otp-color')).toBe(ON_FLAP);
      expect(set.get('--wr-input-otp-focus-shadow')).toContain('0 0 0 3px #8cbaf2');
      const code = themeOf('.wr-input-otp');
      expect(code.get('--wr-input-otp-bg')).toBe('var(--wr-wisskho-card)');
      expect(code.get('--wr-input-otp-size')).toBe('3rem');
      expect(code.get('--wr-input-otp-width')).toBe('2.5rem');
    });

    it('is a toast, a tooltip, a strip of tabs, the head of a dialog and of a window', () => {
      expect(themeOf('.wr-toast').get('--wr-toast-bg')).toBe('var(--wr-wisskho-page)');
      expect(themeOf('.wr-toast').get('--wr-toast-action-color')).toBe(YELLOW);
      expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-tooltip-bg')).toBe('var(--wr-wisskho-page)');
      expect(themeOf('.wr-tabs').get('--wr-tabs-strip-bg')).toBe('var(--wr-wisskho-flap)');
      expect(themeOf('.wr-dialog__title').get('--wr-dialog-title-bg')).toBe('var(--wr-wisskho-page)');
      expect(themeOf('.wr-window').get('--wr-window-chrome-bg')).toBe('var(--wr-wisskho-flap)');
    });

    it('takes every role and every text from the dark scheme, whatever the scheme', () => {
      for (const role of ROLES) {
        for (const part of ['', '-contrast', '-dark', '-darker', '-ink', '-soft']) {
          const name = `--wr-color-${role}${part}`;
          expect(flap.get(name), name).toBe(colours(name)[1]);
        }
      }
      expect(flap.get('--wr-wisskho-muted')).toBe(colours('--wr-wisskho-muted')[1]);
      expect(flap.get('--wr-wisskho-edge')).toBe('transparent');
    });

    it('keeps its text, its roles, its line and its ring readable on both of its tones', () => {
      const muted = flap.get('--wr-wisskho-muted') ?? '';
      for (const tone of FLAP) {
        expect(contrast(muted, tone)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(YELLOW, tone)).toBeGreaterThanOrEqual(4.5);
        for (const role of ROLES) {
          expect(contrast(flap.get(`--wr-color-${role}-ink`) ?? '', tone), role).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(flap.get('--wr-wisskho-line') ?? '', tone)).toBeGreaterThanOrEqual(3);
        expect(contrast(flap.get('--wr-wisskho-focus') ?? '', tone)).toBeGreaterThanOrEqual(3);
      }
      // The ring of the page would not show there.
      expect(contrast(colours('--wr-wisskho-focus')[0], FLAP[0])).toBeLessThan(3);
      expect(flap.get('--wr-wisskho-focus')).toBe('#8cbaf2');
      expect(flap.get('--wr-focus-ring-color')).toBe(FOCUS);
    });

    it('holds a yellow plate for the open tab, with a dark word and a dark ring on it', () => {
      const tabs = themeOf('.wr-tabs');
      expect(tabs.get('--wr-tabs-active-bg')).toBe(YELLOW);
      expect(tabs.get('--wr-tabs-color-active')).toBe('#111111');
      expect(tabs.get('--wr-tabs-color-hover')).toBe(YELLOW);
      expect(tabs.get('--wr-tabs-strip-padding')).toBe('3px');
      expect(tabs.get('--wr-tabs-indicator-width')).toBe('0px');
      expect(themeOf('.wr-tabs .wr-tabs__tab--active').get('--wr-focus-ring-color')).toBe('#111111');
      expect(themeOf('.wr-tabs .wr-tabs__tab .wr-badge').get('--wr-badge-shadow')).toBe('none');
    });

    it('leaves the readout of a chart on the card', () => {
      expect(themeOf('.wr-chart-tooltip').get('--wr-tooltip-bg')).toBe('var(--wr-wisskho-card)');
    });
  });

  describe('a sidebar', () => {
    it('is yellow in the light scheme and dark in the dark one, with a line of 2px at its end', () => {
      expect(side.get('--wr-wisskho-page')).toBe('light-dark(#ffd200, #262626)');
      const menu = themeOf('.wr-sidebar');
      expect(menu.get('--wr-sidebar-bg')).toBe('var(--wr-wisskho-page)');
      expect(menu.get('--wr-sidebar-shadow')).toBe(`inset -2px 0 0 0 ${LINE}`);
      expect(themeOf('.wr-sidebar:dir(rtl)').get('--wr-sidebar-shadow')).toBe(`inset 2px 0 0 0 ${LINE}`);
      expect(menu.get('--wr-sidebar-row-height')).toBe('2.875rem');
      expect(menu.get('--wr-sidebar-row-radius')).toBe('0px');
      // Rows run edge to edge, and only the slots above and below them keep an inset.
      expect(menu.get('--wr-sidebar-padding')).toMatch(/ 0$/);
      expect(menu.get('--wr-sidebar-slot-padding')).toBe('var(--wr-space-lg)');
    });

    it('marks the current row black with a white word in light, and yellow with a black one in dark', () => {
      expect(side.get('--wr-color-primary')).toBe('light-dark(#111111, #ffd200)');
      expect(side.get('--wr-color-primary-contrast')).toBe('light-dark(#ffffff, #111111)');
      expect(contrast('#ffffff', '#111111')).toBeGreaterThanOrEqual(7);
      const row = themeOf('.wr-sidebar__row');
      expect(row.get('--wr-sidebar-row-active-bg')).toBe(MAIN);
      expect(row.get('--wr-sidebar-row-active-color')).toBe(ON_MAIN);
    });

    it('keeps its text, its muted text and its ring readable on both of its grounds', () => {
      const grounds = ['#ffd200', '#262626'];
      const ink = colours('--wr-wisskho-ink');
      const muted = PAIR.exec(side.get('--wr-wisskho-muted') ?? '');
      const focus = colours('--wr-wisskho-focus');
      expect(muted).not.toBeNull();
      for (const scheme of [0, 1]) {
        const hovered = mix(ink[scheme], grounds[scheme], 0.1);
        for (const ground of [grounds[scheme], hovered]) {
          expect(contrast(ink[scheme], ground)).toBeGreaterThanOrEqual(7);
          expect(contrast(muted?.[scheme + 1] ?? '', ground)).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(focus[scheme], grounds[scheme])).toBeGreaterThanOrEqual(3);
      }
    });

    it('lights the arrow beside a current group as the row itself', () => {
      const toggle = themeOf('.wr-sidebar__row--active + .wr-sidebar__toggle');
      expect(toggle.get('--wr-sidebar-chevron')).toBe(ON_MAIN);
      expect(toggle.get('--wr-sidebar-toggle-hover-color')).toBe(ON_MAIN);
      const ring = setting('.wr-sidebar__row--active', '--wr-focus-ring-color');
      expect(ring.map(set => set.get('--wr-focus-ring-color'))).toEqual([ON_MAIN]);
    });
  });

  describe('the arrow', () => {
    const upper = /linear-gradient\(45deg, transparent calc\(50% - [\d.]+px\), /;

    it('stands for the number of the current step, and is mirrored under :dir(rtl)', () => {
      const steps = themeOf('.wr-stepper');
      const drawn = steps.get('--wr-stepper-indicator-active-bg') ?? '';
      expect(drawn).toMatch(upper);
      expect(drawn.endsWith(MAIN)).toBe(true);
      const turned = themeOf('.wr-stepper:dir(rtl)').get('--wr-stepper-indicator-active-bg') ?? '';
      expect(turned).toMatch(/linear-gradient\(135deg, /);
      expect(turned).not.toBe(drawn);
      // No url and no mask: a hook takes a gradient.
      expect(drawn).not.toMatch(/url\(|mask/);
    });

    it('leaves a fault and a done step their own sign', () => {
      const kept = themed.filter(
        rule =>
          rule.selector.includes('.wr-stepper__header--active:is(') &&
          declarations(rule.body).get('--wr-stepper-indicator-active-bg') === MAIN
      );
      expect(kept).toHaveLength(1);
      for (const state of ['completed', 'error', 'warning']) {
        expect(kept[0].selector).toContain(`.wr-stepper__header--${state}`);
      }
    });

    it('parts breadcrumbs, and is mirrored under :dir(rtl)', () => {
      const crumbs = themeOf('.wr-breadcrumbs');
      expect(crumbs.get('--wr-breadcrumbs-separator-bg')).toMatch(upper);
      expect(crumbs.get('--wr-breadcrumbs-separator-width')).toBe('16px');
      expect(crumbs.get('--wr-breadcrumbs-separator-height')).toBe('16px');
      expect(crumbs.get('--wr-breadcrumbs-separator-color')).toBe('transparent');
      const turned = themeOf('.wr-breadcrumbs:dir(rtl)').get('--wr-breadcrumbs-separator-bg');
      expect(turned).not.toBe(crumbs.get('--wr-breadcrumbs-separator-bg'));
    });

    it('never fills a hook that is read as a colour', () => {
      for (const hook of ['--wr-calendar-accent', '--wr-tabs-indicator', '--wr-stepper-accent', '--wr-tabs-border']) {
        for (const rule of themed) {
          expect(declarations(rule.body).get(hook) ?? '', `${rule.selector} ${hook}`).not.toContain('gradient');
        }
      }
    });
  });

  describe('a field', () => {
    it('stands in a line of 2px: a border of 1px and 1px inside it', () => {
      expect(root.get('--wr-wisskho-field-edge')).toBe(LINE);
      expect(root.get('--wr-wisskho-ring')).toBe(`inset 0 0 0 1px ${LINE}`);
      for (const block of ['input', 'input-group', 'select', 'cascader']) {
        expect(themeOf(`.wr-${block}`).get(`--wr-${block}-shadow`), block).toBe('var(--wr-wisskho-ring)');
        expect(themeOf(`.wr-${block}`).get(`--wr-${block}-border`), block).toBe('var(--wr-wisskho-field-edge)');
      }
    });

    it('thickens to 3px of ink under the pointer, and moves no text', () => {
      expect(root.get('--wr-wisskho-field-edge-hover')).toBe(INK);
      expect(root.get('--wr-wisskho-ring-hover')).toBe(`inset 0 0 0 2px ${INK}`);
      const hovered = themeOf('.wr-input:hover:not(:focus, :disabled, [readonly])');
      expect(hovered.get('--wr-input-shadow')).toBe('var(--wr-wisskho-ring-hover)');
      // A border of another width would move the text.
      for (const rule of themed) {
        expect(declarations(rule.body).has('--wr-input-border-width'), rule.selector).toBe(false);
      }
    });

    it('takes 3px of the focus over its line at work, and leaves 1px of the line inside', () => {
      expect(root.get('--wr-focus-ring-width')).toBe('3px');
      expect(root.get('--wr-focus-ring-offset')).toBe('2px');
      expect(root.get('--wr-focus-ring-color')).toBe(FOCUS);
      expect(root.get('--wr-wisskho-field-edge-focus')).toBe(FOCUS);
      expect(root.get('--wr-wisskho-ring-focus')).toBe(
        `inset 0 0 0 1px ${FOCUS}, inset 0 0 0 2px ${LINE}, 0 0 0 1px ${FOCUS}`
      );
      const input = themeOf('.wr-input:focus:not(:disabled)');
      expect(input.get('--wr-input-border')).toBe('var(--wr-wisskho-field-edge-focus)');
      expect(input.get('--wr-input-shadow')).toBe('var(--wr-wisskho-ring-focus)');
    });

    it('keeps the line of a wrong value inside the ring, and deepens it under the pointer', () => {
      const wrong = 'var(--wr-color-danger-ink)';
      const focused = setting('.wr-form-field--invalid', '--wr-wisskho-ring-focus').map(set =>
        set.get('--wr-wisskho-ring-focus')
      );
      expect(focused.length).toBeGreaterThan(0);
      for (const value of focused) expect(value).toBe(`inset 0 0 0 2px ${wrong}, 0 0 0 3px ${FOCUS}`);
      const rest = setting('.wr-form-field--invalid', '--wr-wisskho-ring').map(set => set.get('--wr-wisskho-ring'));
      expect(rest.length).toBeGreaterThan(0);
      for (const value of rest) expect(value).toBe(`inset 0 0 0 2px ${wrong}`);
      const live = setting('.wr-form-field--invalid', '--wr-wisskho-field-edge-hover').map(set =>
        set.get('--wr-wisskho-field-edge-hover')
      );
      expect(live.length).toBeGreaterThan(0);
      for (const value of live) expect(value).toBe(`color-mix(in oklab, ${wrong}, var(--wr-wisskho-deep) 26%)`);
    });
  });

  it.each([
    ['--wr-statistic-value-bg', 'none', 'background'],
    ['--wr-statistic-value-padding', '0px', 'padding'],
    ['--wr-statistic-value-radius', '0px', 'border-radius'],
    ['--wr-statistic-value-color', 'inherit', 'color'],
    ['--wr-statistic-value-align', 'auto', 'align-self'],
  ])('adds %s to a statistic, which draws nothing by default', (hook, value, property) => {
    const own = sheet('statistic');
    const declared = own.filter(rule => selectors(rule.selector).includes('.wr-statistic'));
    expect(declared.map(rule => declarations(rule.body).get(hook)).filter(Boolean)).toEqual([value]);
    const read = own.filter(rule => selectors(rule.selector).includes('.wr-statistic__value'));
    expect(read.map(rule => declarations(rule.body).get(property)).filter(Boolean)).toEqual([`var(${hook})`]);
  });

  it('adds a width to a cell of a code, which is its height by default', () => {
    const own = sheet('input-otp');
    const declared = own.filter(rule => selectors(rule.selector).includes('.wr-input-otp'));
    expect(declared.map(rule => declarations(rule.body).get('--wr-input-otp-width')).filter(Boolean)).toEqual([
      'var(--wr-input-otp-size)',
    ]);
    const read = own.filter(rule => selectors(rule.selector).includes('.wr-input-otp__cell'));
    expect(read.map(rule => declarations(rule.body).get('width')).filter(Boolean)).toEqual([
      'var(--wr-input-otp-width)',
    ]);
  });

  it('draws a message as a card in a line of its role, behind a plate of 62px with the sign', () => {
    const alert = themeOf('.wr-alert');
    expect(alert.get('--wr-alert-bg')).toBe('var(--wr-wisskho-card)');
    expect(alert.get('--wr-alert-border')).toBe('var(--wr-wisskho-plate)');
    expect(alert.get('--wr-alert-border-width')).toBe('2px');
    expect(alert.get('--wr-alert-icon-width')).toBe('3.875rem');
    expect(alert.get('--wr-alert-icon-height')).toBe('auto');
    expect(alert.get('--wr-alert-icon-bg')).toBe('var(--wr-wisskho-plate)');
    expect(alert.get('--wr-alert-icon-margin')).toMatch(/ 0 calc\(-1 \* var\(--wr-alert-padding-y\)\) calc\(/);
    expect(themeOf('.wr-alert:dir(rtl)').get('--wr-alert-icon-margin')).toMatch(/ 0$/);
    for (const role of ROLES) {
      const own = themeOf(`.wr-alert.wr-alert--${role}`);
      expect(own.get('--wr-wisskho-plate')).toBe(`var(--wr-color-${role})`);
      expect(own.get('--wr-alert-icon-color')).toBe(`var(--wr-color-${role}-contrast)`);
      expect(own.get('--wr-alert-title')).toBe(INK);
    }
  });

  it('marks a chosen row of a table with a bar of 5px at its start', () => {
    const table = themeOf('.wr-table');
    expect(table.get('--wr-table-row-selected')).toBe('var(--wr-color-primary-soft)');
    expect(table.get('--wr-table-row-selected-shadow')).toBe('inset 5px 0 0 0 var(--wr-color-primary-ink)');
    expect(themeOf('.wr-table:dir(rtl)').get('--wr-table-row-selected-shadow')).toBe(
      'inset -5px 0 0 0 var(--wr-color-primary-ink)'
    );
    expect(table.get('--wr-table-head-border-width')).toBe('3px');
    expect(table.get('--wr-table-border')).toBe(HAIR);
  });

  it('frames what opens over the page in 2px: a border and 1px of shadow', () => {
    const ring = `0 0 0 1px ${LINE}`;
    expect(root.get('--wr-overlay-arrow-border-width')).toBe('2px');
    expect(themeOf('.wr-dropdown-menu').get('--wr-dropdown-shadow')).toBe(ring);
    expect(themeOf('.wr-select-panel').get('--wr-select-panel-shadow')).toBe(ring);
    expect(themeOf('.wr-dialog-panel').get('--wr-dialog-shadow')).toBe(ring);
    expect(themeOf('.wr-popover-overlay > *').get('--wr-popover-shadow')).toBe(ring);
  });

  it('outlines a count in the colour of what it lies on, as the ring of a face', () => {
    expect(themeOf('.wr-badge').get('--wr-badge-shadow')).toBe('0 0 0 2px var(--wr-wisskho-ground)');
    expect(themeOf('.wr-badge').get('--wr-badge-radius')).toBe('0px');
    expect(themeOf('.wr-avatar-group').get('--wr-avatar-group-ring-color')).toBe('var(--wr-wisskho-ground)');
    expect(themeOf('.wr-timeline-item').get('--wr-timeline-item-dot-halo')).toBe('var(--wr-wisskho-ground)');
    expect(root.get('--wr-wisskho-ground')).toBe(root.get('--wr-wisskho-page'));
    const card = themed.filter(rule => declarations(rule.body).get('--wr-wisskho-ground') === 'var(--wr-wisskho-card)');
    expect(card).toHaveLength(1);
    for (const surface of ['.wr-card', '.wr-dialog-panel', '.wr-drawer__panel', '.wr-popover-overlay']) {
      expect(card[0].selector).toContain(surface);
    }
  });

  it('closes the fill of a slider and of a bar that runs with no end with the line they lie over', () => {
    const sides = (fill = ''): number => fill.split(`${LINE} 2px`).length - 1;
    const slider = themeOf('.wr-slider').get('--wr-slider-fill');
    const running = themeOf('.wr-progress.wr-progress--indeterminate').get('--wr-progress-bar');
    for (const fill of [slider, running]) {
      expect(sides(fill)).toBe(2);
      expect(fill).toContain('linear-gradient(90deg,');
    }
  });

  it('draws plain bars and the swatch of their chip in one colour, and leaves a series its own', () => {
    const plain = 'light-dark(#1b1b1b, #8a8a82)';
    for (const part of ['.wr-bar-chart:not(.wr-bar-chart--series)', '.wr-bar-chart__tooltip']) {
      expect(setting(part, '--wr-chart-1').map(set => set.get('--wr-chart-1'))).toEqual([plain]);
    }
    expect(themeOf('.wr-bar-chart').has('--wr-chart-1')).toBe(false);
  });

  it('keeps a bar straight on an axis of 3px, parts a pile by 2px and draws a line with straight ends', () => {
    expect(root.get('--wr-chart-bar-radius')).toBe('0px');
    expect(themeOf('.wr-bar-chart').get('--wr-chart-zero-width')).toBe('3px');
    expect(themeOf('.wr-bar-chart').get('--wr-bar-chart-plot-gap')).toBe('14px');
    const piles = setting('.wr-bar-chart', '--wr-bar-chart-bar-shadow').map(
      set => set.get('--wr-bar-chart-bar-shadow') ?? ''
    );
    expect(piles.some(value => value.includes('2px 0 0 var(--wr-bar-chart-separator)'))).toBe(true);
    const line = themeOf('.wr-line-chart');
    expect(line.get('--wr-line-chart-line-width')).toBe('4px');
    expect(line.get('--wr-line-chart-line-cap')).toBe('butt');
    expect(line.get('--wr-line-chart-area-opacity')).toBe('0.1');
    expect(themeOf('.wr-donut-chart').get('--wr-donut-chart-slice-gap-width')).toBe('3px');
    expect(themeOf('.wr-chart-legend').get('--wr-chart-legend-dot-size')).toBe('14px');
  });

  it('gives every series a colour that is told from the ground of both schemes', () => {
    const grounds = colours('--wr-wisskho-page');
    const cards = colours('--wr-wisskho-card');
    for (let series = 1; series <= 7; series++) {
      const colour = colours(`--wr-chart-${series}`);
      for (const scheme of [0, 1]) {
        expect(contrast(colour[scheme], grounds[scheme]), `chart-${series} ${scheme}`).toBeGreaterThanOrEqual(3);
        expect(contrast(colour[scheme], cards[scheme]), `chart-${series} ${scheme}`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('draws text in the ink and a line in the line, never in a ramp step', () => {
    expect(root.get('--wr-color-on-surface')).toBe(INK);
    expect(root.get('--wr-border-base')).toBe(LINE);
    const retoned = [SCOPE, `${SCOPE} ${FLAPS}`, `${SCOPE} .wr-sidebar`];
    for (const rule of themed) {
      if (retoned.includes(rule.selector)) continue;
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toMatch(/var\(--wr-color-gray-\d/);
      }
    }
  });

  it('retunes the inks and the lines for prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    const inks = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) inks.set(property, value);
    expect(inks.get('--wr-wisskho-muted')).toBe('light-dark(#494944, #b9b9b0)');
    expect(inks.get('--wr-wisskho-line')).toBe('light-dark(#111111, #96968f)');
    expect(inks.get('--wr-wisskho-hair')).toBe('light-dark(#7d7d79, #7c7c78)');
    for (const role of ROLES) {
      const pair = PAIR.exec(inks.get(`--wr-color-${role}-ink`) ?? root.get(`--wr-color-${role}-ink`) ?? '');
      expect(pair, role).not.toBeNull();
      for (const ground of ['--wr-wisskho-page', '--wr-wisskho-card', '--wr-wisskho-sunk', `--wr-color-${role}-soft`]) {
        const under = colours(ground);
        expect(contrast(pair?.[1] ?? '', under[0]), `${role} on ${ground} light`).toBeGreaterThanOrEqual(7);
        expect(contrast(pair?.[2] ?? '', under[1]), `${role} on ${ground} dark`).toBeGreaterThanOrEqual(7);
      }
    }
  });
});
