import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `herkins` theme, read from COMPILED CSS. It brings the hooks of the face
 * of the title and of the hint of a step, and of the middle of a dot of a line
 * chart, each drawing nothing new by default.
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

describe('herkins theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('herkins');

  const INK = 'var(--wr-herkins-ink)';
  const LINE = 'var(--wr-herkins-line)';
  const HAIR = 'var(--wr-herkins-hair)';
  const FOCUS = 'var(--wr-herkins-focus)';
  const SERIF = 'var(--wr-herkins-serif)';
  const MAIN = 'var(--wr-color-primary)';
  const ON_MAIN = 'var(--wr-color-primary-contrast)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;
  const NIGHTS = ':is(.wr-toast, .wr-tooltip:not(.wr-chart-tooltip), .wr-alert.wr-alert--offline)';
  const COAT = ['#12467f', '#0a2344'];
  const ON_COAT = '#f1f7f8';
  /** One bristle of the brush, at the start and at the end of a fill. */
  const START = /conic-gradient\(from 58deg at 0 50%, /g;
  const END = /conic-gradient\(from 238deg at 100% 50%, /g;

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

  /** What the theme sets on the root under `prefers-contrast: more`. */
  const more = new Map<string, string>(
    themed.filter(rule => rule.media && rule.selector === SCOPE).flatMap(rule => [...declarations(rule.body)])
  );

  const night = region(NIGHTS);
  const side = region('.wr-sidebar');

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/herkins']).toEqual({ sass: './themes/herkins/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-herkins', '1']]);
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
    expect(root.get('--wr-herkins-page')).toBe('light-dark(#f7f8f5, #0f3057)');
    expect(root.get('--wr-herkins-card')).toBe('light-dark(#ffffff, #143a67)');
    expect(root.get('--wr-herkins-sunk')).toBe('light-dark(#e8eef2, #1a4577)');
    expect(root.get('--wr-herkins-ink')).toBe('light-dark(#0f2f55, #f3f7f8)');
    expect(root.get('--wr-herkins-muted')).toBe('light-dark(#4a6382, #b5cbe0)');
    expect(root.get('--wr-herkins-line')).toBe('light-dark(#4a6f9b, #86aace)');
    expect(root.get('--wr-herkins-hair')).toBe('light-dark(#cbd7e2, #2f5684)');
    expect(root.get('--wr-herkins-focus')).toBe('light-dark(#b26a00, #f7cd84)');
    expect(root.get('--wr-herkins-coat')).toBe(`light-dark(${COAT[0]}, ${COAT[1]})`);
    expect(root.get('--wr-color-primary')).toBe('light-dark(#12467f, #e9f3f7)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#a02a34, #ffb0a8)');
    expect(root.get('--wr-color-warning')).toBe('light-dark(#d9a03c, #f7cd84)');
    expect(root.get('--wr-color-success')).toBe('light-dark(#1d6048, #8fe0bd)');
    expect(root.get('--wr-color-info')).toBe('light-dark(#1c6a9c, #9ccdf6)');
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
        if (property.startsWith('--wr-herkins-')) known.add(property);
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

  it('ships no font and no picture, and names faces a system carries', () => {
    const source = readFileSync(join(LIB, 'themes', 'herkins', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("'PT Sans', 'Segoe UI', sans-serif");
    expect(root.get('--wr-herkins-serif')).toBe("'STIX Two Text', cambria, georgia, serif");
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'herkins', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to John Herschel and Anna Atkins');
    expect(source.match(/herschel/gi)).toHaveLength(1);
    expect(source.match(/atkins/gi)).toHaveLength(1);
  });

  it('writes no bare zero and blurs nothing', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
      }
    }
  });

  it('casts no shadow and keeps corners at 2px', () => {
    for (const name of ['xs', 'sm', 'overlay', 'float', 'modal']) {
      expect(root.get(`--wr-shadow-${name}`), name).toBe('none');
    }
    for (const name of ['sm', 'base', 'lg']) expect(root.get(`--wr-border-radius-${name}`), name).toBe('2px');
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

  it.each(ROLES)('keeps the ink of %s readable on the page, a card, what is sunk and its tint', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of ['--wr-herkins-page', '--wr-herkins-card', '--wr-herkins-sunk', `--wr-color-${role}-soft`]) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text and muted text readable on every ground', () => {
    for (const text of ['--wr-herkins-ink', '--wr-herkins-muted']) {
      const ink = colours(text);
      for (const ground of ['--wr-herkins-page', '--wr-herkins-card', '--wr-herkins-sunk']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(ink[scheme], under[scheme]), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('keeps a line and the ring told from the page and a card', () => {
    for (const mark of ['--wr-herkins-line', '--wr-herkins-focus']) {
      const colour = colours(mark);
      for (const ground of ['--wr-herkins-page', '--wr-herkins-card']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(colour[scheme], under[scheme]), `${mark} on ${ground}`).toBeGreaterThanOrEqual(3);
        }
      }
    }
    expect(root.get('--wr-focus-ring-color')).toBe(FOCUS);
    expect(root.get('--wr-border-base')).toBe(LINE);
    expect(root.get('--wr-border-subtle')).toBe(HAIR);
    expect(root.get('--wr-color-on-surface')).toBe(INK);
  });

  describe('the brush', () => {
    const filled = (role: string): string[] =>
      setting(`.wr-btn:is(.wr-btn--${role}, [color=${role}])`, '--wr-btn-bg').map(set => set.get('--wr-btn-bg') ?? '');

    it.each(ROLES)('fills a %s button: five bristles a side over a solid middle', role => {
      const rest = filled(role).find(value => value.includes(`var(--wr-color-${role}) 64deg`)) ?? '';
      expect(rest.match(START)).toHaveLength(5);
      expect(rest.match(END)).toHaveLength(5);
      expect(
        rest.endsWith(
          `linear-gradient(var(--wr-color-${role}), var(--wr-color-${role})) 50% 0/calc(100% - 12px) 100% no-repeat`
        )
      ).toBe(true);
    });

    it.each(ROLES)('deepens with the pointer and a press on a %s button', role => {
      const fills = filled(role);
      expect(fills.some(value => value.includes(`var(--wr-color-${role}-dark) 64deg`))).toBe(true);
      expect(fills.some(value => value.includes(`var(--wr-color-${role}-darker) 64deg`))).toBe(true);
    });

    it('is flat on a pill and inside a group, where a ragged side would break the shape', () => {
      const flat = themed.filter(
        rule =>
          rule.selector.includes(':is(.wr-btn-group > .wr-btn, .wr-btn.wr-btn--pill):is(.wr-btn--primary') &&
          declarations(rule.body).has('--wr-btn-bg')
      );
      expect(flat.length).toBeGreaterThan(0);
      for (const rule of flat) expect(declarations(rule.body).get('--wr-btn-bg')).toMatch(/^var\(--wr-color-primary/);
    });

    it('leaves a plain button a line of 1px with no fill', () => {
      const plain = setting('.wr-btn:not(.wr-btn--ghost', '--wr-btn-bg').map(set => set.get('--wr-btn-bg'));
      expect(plain.slice(0, 3)).toEqual(['transparent', 'var(--wr-herkins-sunk)', HAIR]);
    });

    it('fills the chosen day of a calendar, wide enough for two figures', () => {
      const day = themeOf(
        '.wr-calendar :is(.wr-calendar__label, .wr-calendar__today, .wr-calendar__nav, .wr-calendar__day, .wr-calendar__chip)'
      );
      const fill = day.get('--wr-calendar-selected-bg') ?? '';
      expect(fill.match(START)).toHaveLength(5);
      expect(fill.match(END)).toHaveLength(5);
      expect(themeOf('.wr-calendar').get('--wr-calendar-width')).toBe('23rem');
      expect(themeOf('.wr-date-range-panel .wr-calendar').get('--wr-calendar-width')).toBe(
        'min(23rem, 100vw - 3.25rem)'
      );
    });

    it('ends a progress in three bristles, at its start under :dir(rtl)', () => {
      const bar = themeOf('.wr-progress').get('--wr-progress-bar') ?? '';
      expect(bar.match(END)).toHaveLength(3);
      expect(bar.match(START)).toBeNull();
      const turned = themeOf('.wr-progress:dir(rtl)').get('--wr-progress-bar') ?? '';
      expect(turned.match(START)).toHaveLength(3);
      expect(turned.match(END)).toBeNull();
      expect(themeOf('.wr-progress').get('--wr-progress-track')).toBe(
        `linear-gradient(${LINE}, ${LINE}) 0 50%/100% 1px no-repeat`
      );
    });

    it('is ragged at both sides on a progress that knows no end', () => {
      const bar = themeOf('.wr-progress.wr-progress--indeterminate').get('--wr-progress-bar') ?? '';
      expect(bar.match(START)).toHaveLength(5);
      expect(bar.match(END)).toHaveLength(5);
    });
  });

  describe('night', () => {
    it('wears the other scheme under a toast, a tooltip and an alert of a lost connection', () => {
      expect(night.get('--wr-herkins-page')).toBe('light-dark(#0f2f55, #e9f3f7)');
      expect(night.get('--wr-herkins-ink')).toBe('light-dark(#ffffff, #0f3057)');
      expect(themeOf('.wr-toast').get('--wr-toast-bg')).toBe('var(--wr-herkins-page)');
      expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-tooltip-bg')).toBe('var(--wr-herkins-page)');
    });

    it('takes every role from the other scheme', () => {
      for (const role of ROLES) {
        for (const part of ['', '-contrast', '-ink']) {
          const name = `--wr-color-${role}${part}`;
          const [light, dark] = colours(name);
          expect(night.get(name), name).toBe(`light-dark(${dark}, ${light})`);
        }
      }
    });

    it('keeps its text, its inks, its line and its ring readable', () => {
      const ground = PAIR.exec(night.get('--wr-herkins-page') ?? '');
      expect(ground).not.toBeNull();
      const read = (name: string): string[] => (PAIR.exec(night.get(name) ?? '') ?? []).slice(1);
      for (const scheme of [0, 1]) {
        const under = ground?.[scheme + 1] ?? '';
        expect(contrast(read('--wr-herkins-ink')[scheme], under)).toBeGreaterThanOrEqual(7);
        expect(contrast(read('--wr-herkins-muted')[scheme], under)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(read('--wr-herkins-line')[scheme], under)).toBeGreaterThanOrEqual(3);
        expect(contrast(read('--wr-herkins-focus')[scheme], under)).toBeGreaterThanOrEqual(3);
        for (const role of ROLES) {
          expect(contrast(read(`--wr-color-${role}-ink`)[scheme], under), role).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it('underlines the action of a toast and no other button of it', () => {
      expect(themeOf('.wr-toast__action--run').get('--wr-toast-action-shadow')).toBe('inset 0 -1px 0 currentcolor');
      expect(themeOf('.wr-toast__action--run:hover').get('--wr-toast-action-shadow')).toBe(
        'inset 0 -2px 0 currentcolor'
      );
      expect(setting('.wr-toast', '--wr-toast-action-shadow')).toHaveLength(2);
    });

    it('leaves the readout of a chart on the card', () => {
      expect(themeOf('.wr-chart-tooltip').get('--wr-tooltip-bg')).toBe('var(--wr-herkins-card)');
    });
  });

  describe('the coat', () => {
    it('lies under a sidebar, dark in both schemes', () => {
      expect(side.get('--wr-herkins-page')).toBe('var(--wr-herkins-coat)');
      expect(side.get('--wr-herkins-ink')).toBe(ON_COAT);
      expect(side.get('--wr-sidebar-bg')).toBe('var(--wr-herkins-page)');
      expect(side.get('--wr-sidebar-shadow')).toBe('none');
    });

    it('keeps its text, its muted text, its line and its ring readable on both of its tones', () => {
      for (const tone of COAT) {
        expect(contrast(ON_COAT, tone)).toBeGreaterThanOrEqual(7);
        expect(contrast(side.get('--wr-herkins-muted') ?? '', tone)).toBeGreaterThanOrEqual(4.5);
        expect(contrast(side.get('--wr-herkins-line') ?? '', tone)).toBeGreaterThanOrEqual(3);
        expect(contrast(side.get('--wr-herkins-focus') ?? '', tone)).toBeGreaterThanOrEqual(3);
        for (const role of ROLES) {
          expect(contrast(side.get(`--wr-color-${role}-ink`) ?? '', tone), role).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it('marks the current row light with a dark word, in both schemes', () => {
      const fill = side.get('--wr-color-primary') ?? '';
      const word = side.get('--wr-color-primary-contrast') ?? '';
      expect(fill).toMatch(/^#[0-9a-f]{6}$/);
      expect(contrast(word, fill)).toBeGreaterThanOrEqual(7);
      for (const tone of COAT) expect(contrast(fill, tone)).toBeGreaterThanOrEqual(3);
      const row = themeOf('.wr-sidebar__row');
      expect(row.get('--wr-sidebar-row-active-bg')).toBe(MAIN);
      expect(row.get('--wr-sidebar-row-active-color')).toBe(ON_MAIN);
    });

    it('is the ground under a window that is open', () => {
      expect(root.get('--wr-color-overlay')).toBe('color-mix(in srgb, var(--wr-herkins-coat) 92%, transparent)');
    });
  });

  describe('type', () => {
    it('sets large text and the figure of a total in the serif at 400', () => {
      const statistic = themeOf('.wr-statistic');
      expect(statistic.get('--wr-statistic-value-font-family')).toBe(SERIF);
      expect(themeOf('.wr-gauge').get('--wr-gauge-text-font-weight')).toBe('400');
      expect(themeOf('.wr-gauge').get('--wr-gauge-suffix-font-weight')).toBe('400');
    });

    it('sets the reading of a dial at 32px', () => {
      const reading = themeOf('.wr-knob__text');
      expect(reading.get('--wr-knob-text-font-size')).toBe('2rem');
      expect(reading.get('--wr-knob-text-font-weight')).toBe('400');
    });

    it('sets the title of an empty state as the title of a result', () => {
      for (const part of ['empty', 'result']) {
        const block = themeOf(`.wr-${part}`);
        expect(block.get(`--wr-${part}-title-font-family`), part).toBe(SERIF);
        expect(block.get(`--wr-${part}-title-font-weight`), part).toBe('400');
      }
    });

    it('sets the title of a step in the serif and its hint in the sans', () => {
      expect(themeOf('.wr-stepper .wr-stepper__label').get('--wr-stepper-label-font-family')).toBe(SERIF);
      expect(
        themeOf('.wr-stepper :is(.wr-stepper__description, .wr-stepper__optional)').get('--wr-stepper-hint-font-family')
      ).toBe('var(--wr-font-family-base)');
    });
  });

  describe('a hook the theme brings', () => {
    const own = (name: string, selector: string): Map<string, string> =>
      new Map(
        sheet(name)
          .filter(rule => selectors(rule.selector).includes(selector))
          .flatMap(rule => [...declarations(rule.body)])
      );

    it('leaves the title and the hint of a step in the face of the stepper', () => {
      expect(own('stepper', '.wr-stepper__label').get('--wr-stepper-label-font-family')).toBe('inherit');
      const hint = sheet('stepper').find(rule => declarations(rule.body).has('--wr-stepper-hint-font-family'));
      expect(declarations(hint?.body ?? '').get('--wr-stepper-hint-font-family')).toBe('inherit');
    });

    it('reads both faces at no weight, so a rule of an app still wins', () => {
      const reads = sheet('stepper').filter(rule => /font-family:\s*var\(--wr-stepper-(label|hint)-/.test(rule.body));
      expect(reads).toHaveLength(2);
      for (const rule of reads) expect(rule.selector).toMatch(/^:where\(/);
    });

    it('draws no middle in a dot of a line chart', () => {
      const chart = own('charts/line-chart', '.wr-line-chart');
      expect(chart.get('--wr-line-chart-dot-center-size')).toBe('0px');
      expect(chart.get('--wr-line-chart-dot-center')).toBe('var(--wr-chart-separator)');
    });

    it('opens the dots of a line chart into rings of the ground', () => {
      const chart = themeOf('.wr-line-chart');
      expect(chart.get('--wr-line-chart-dot-center-size')).toBe('6px');
      expect(chart.get('--wr-line-chart-dot-center')).toBe('var(--wr-herkins-ground)');
    });
  });

  it('keeps the gaps of a dialog from adding up, only between neighbours', () => {
    const title = themeOf('.wr-dialog__title:has(+ .wr-dialog__content)').get('--wr-dialog-title-padding');
    expect(title).toBe('var(--wr-dialog-padding-y) var(--wr-dialog-padding-x) 0px');
    const alone = themeOf('.wr-dialog__content');
    expect(alone.get('--wr-herkins-gap-above')).toBe('var(--wr-dialog-padding-y)');
    expect(alone.get('--wr-herkins-gap-below')).toBe('var(--wr-dialog-padding-y)');
    expect(themeOf('.wr-dialog__title + .wr-dialog__content').get('--wr-herkins-gap-above')).toBe('0.625rem');
    expect(themeOf('.wr-dialog__content:has(+ .wr-dialog__footer)').get('--wr-herkins-gap-below')).toBe('0px');
  });

  it('draws the handle of a dial as a ring of its value, and a gauge with straight ends', () => {
    expect(themeOf('.wr-knob__surface').get('--wr-knob-handle-border')).toBe(
      'var(--wr-knob-value-color, var(--wr-color-primary-ink))'
    );
    expect(themeOf('.wr-gauge').get('--wr-gauge-linecap')).toBe('butt');
  });

  it('keeps the current item of a bottom bar in the ink, since the bar is a card', () => {
    expect(themeOf('.wr-bottom-nav').get('--wr-bottom-nav-current-color')).toBe(INK);
    expect(themeOf(':is(.wr-bottom-nav, .wr-bottom-nav__sheet)').get('--wr-bottom-nav-current-color')).toBe(ON_MAIN);
  });

  it('rules the rows of a legend beside a chart with a hair', () => {
    expect(themeOf('.wr-chart-legend').get('--wr-chart-legend-side-rule')).toBe(`1px solid ${HAIR}`);
  });

  it('gives every series a colour that is told from the ground of both schemes', () => {
    const card = colours('--wr-herkins-card');
    const page = colours('--wr-herkins-page');
    for (let index = 1; index <= 7; index++) {
      const series = colours(`--wr-chart-${index}`);
      for (const scheme of [0, 1]) {
        expect(contrast(series[scheme], card[scheme]), `series ${index} on a card`).toBeGreaterThanOrEqual(3);
        expect(contrast(series[scheme], page[scheme]), `series ${index} on the page`).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it('retunes the muted text, the lines and the inks for prefers-contrast: more', () => {
    expect(more.get('--wr-herkins-muted')).toBe('light-dark(#324e70, #d3e0ec)');
    expect(more.get('--wr-herkins-line')).toBe('light-dark(#486c98, #97b6d5)');
    expect(more.get('--wr-herkins-hair')).toBe('light-dark(#6c829d, #7a94b2)');
    const grounds = ['--wr-herkins-page', '--wr-herkins-card', '--wr-herkins-sunk'].map(colours);
    const muted = PAIR.exec(more.get('--wr-herkins-muted') ?? '');
    const hair = PAIR.exec(more.get('--wr-herkins-hair') ?? '');
    for (const scheme of [0, 1]) {
      for (const ground of grounds) {
        expect(contrast(muted?.[scheme + 1] ?? '', ground[scheme])).toBeGreaterThanOrEqual(7);
        for (const role of ROLES) {
          const ink = PAIR.exec(more.get(`--wr-color-${role}-ink`) ?? '');
          expect(contrast(ink?.[scheme + 1] ?? '', ground[scheme]), `${role} ${scheme}`).toBeGreaterThanOrEqual(7);
        }
      }
      expect(contrast(hair?.[scheme + 1] ?? '', grounds[1][scheme])).toBeGreaterThanOrEqual(3);
    }
  });
});
