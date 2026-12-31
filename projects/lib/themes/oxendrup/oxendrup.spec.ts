import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, strip, themeSheet } from '../spec-theme';

/**
 * The `oxendrup` theme, read from COMPILED CSS. It adds no hook: the engraving,
 * the braid and the signs of dots are all drawn through hooks that read a
 * background.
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

describe('oxendrup theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('oxendrup');

  const INK = 'var(--wr-oxendrup-ink)';
  const LINE = 'var(--wr-oxendrup-line)';
  const FOCUS = 'var(--wr-oxendrup-focus)';
  const REST = 'color-mix(in srgb, var(--wr-oxendrup-line) 80%, transparent)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;

  const engraving = (on: string): string =>
    `repeating-radial-gradient(circle at 14% -190%, color-mix(in srgb, ${on} 18%, transparent) 0 1px, transparent 1px 5px)`;
  const braid = (color: string, side = 'left'): string =>
    ['0px', '8.67px', '17.33px']
      .map(
        at =>
          `radial-gradient(ellipse 13px 6.5px, transparent 88%, ${color} 93% 98%, transparent) ` +
          `${side} ${at} center/26px 14px repeat-x`
      )
      .join(', ');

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

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/oxendrup']).toEqual({ sass: './themes/oxendrup/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-oxendrup', '1']]);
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
    expect(root.get('--wr-oxendrup-page')).toBe('light-dark(#f6f1e6, #17152a)');
    expect(root.get('--wr-oxendrup-card')).toBe('light-dark(#fffdf8, #201d38)');
    expect(root.get('--wr-oxendrup-sunk')).toBe('light-dark(#ece4d6, #2b2748)');
    expect(root.get('--wr-oxendrup-ink')).toBe('light-dark(#1f1b3a, #f1ecdf)');
    expect(root.get('--wr-oxendrup-muted')).toBe('light-dark(#5f5872, #b3abca)');
    expect(root.get('--wr-oxendrup-line')).toBe('light-dark(#8f86a8, #6d6496)');
    expect(root.get('--wr-oxendrup-focus')).toBe('light-dark(#1c4c9c, #96b9f8)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#4b2e83, #bda4f4)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#a91b36, #ff909f)');
    expect(root.get('--wr-color-warning')).toBe('light-dark(#e2a11d, #f3bd58)');
    expect(root.get('--wr-color-success')).toBe('light-dark(#0c6549, #72d3aa)');
    expect(root.get('--wr-color-info')).toBe('light-dark(#1c4c9c, #96b9f8)');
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
        if (property.startsWith('--wr-oxendrup-')) known.add(property);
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
    const source = readFileSync(join(LIB, 'themes', 'oxendrup', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("'Avenir Next', avenir, 'Nunito Sans', 'Segoe UI', sans-serif");
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'oxendrup', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Ootje Oxenaar and Jaap Drupsteen');
    expect(source.match(/oxenaar/gi)).toHaveLength(1);
    expect(source.match(/drupsteen/gi)).toHaveLength(1);
  });

  it('writes no bare zero and blurs nothing', () => {
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toBe('0');
        expect(value, `${rule.selector} ${property}`).not.toMatch(/blur\(/);
      }
    }
  });

  it.each(ROLES)('keeps the label of %s readable on its fill, at rest, hovered and pressed', role => {
    const on = colours(`--wr-color-${role}-contrast`);
    for (const step of ['', '-dark', '-darker']) {
      const fill = colours(`--wr-color-${role}${step}`);
      for (const scheme of [0, 1]) {
        expect(contrast(on[scheme], fill[scheme]), `${role}${step} ${scheme}`).toBeGreaterThanOrEqual(4.5);
        // A line of the engraving is the label's colour at 18% over the fill.
        const line = mix(on[scheme], fill[scheme], 0.18);
        expect(contrast(on[scheme], line), `${role}${step} line ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(ROLES)('keeps the word of an outlined %s button readable under a press', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    const soft = colours(`--wr-color-${role}-soft`);
    const page = colours('--wr-oxendrup-page');
    expect(contrast(ink[0], mix(ink[0], soft[0], 0.1))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink[1], mix(page[1], soft[1], 0.4))).toBeGreaterThanOrEqual(4.5);
    const pressed = setting(`.wr-btn--${role}`, '--wr-btn-bg').map(set => set.get('--wr-btn-bg') ?? '');
    expect(pressed).toContain(
      `light-dark(color-mix(in srgb, var(--wr-color-${role}-ink) 10%, var(--wr-color-${role}-soft)), ` +
        `color-mix(in srgb, var(--wr-oxendrup-page) 40%, var(--wr-color-${role}-soft)))`
    );
  });

  it('sets the label on an engraving heavy', () => {
    expect(themeOf('.wr-calendar').get('--wr-calendar-day-font-weight')).toBe('700');
    expect(themeOf('.wr-segmented .wr-segmented__option--selected').get('--wr-segmented-font-weight')).toBe('600');
  });

  it('rings the chosen day and the current sidebar row in the colour of their label', () => {
    const label = 'var(--wr-color-primary-contrast)';
    const day = setting('.wr-calendar__day', '--wr-calendar-selected-focus-color');
    expect(day.map(set => set.get('--wr-calendar-selected-focus-color'))).toEqual([label]);
    const row = setting('.wr-sidebar__row--active', '--wr-focus-ring-color');
    expect(row.map(set => set.get('--wr-focus-ring-color'))).toEqual([label]);
  });

  it.each(ROLES)('keeps the ink of %s readable on the page, a card and its tint', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of ['--wr-oxendrup-page', '--wr-oxendrup-card', `--wr-color-${role}-soft`]) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text and muted text readable on every ground', () => {
    for (const text of ['--wr-oxendrup-ink', '--wr-oxendrup-muted']) {
      const ink = colours(text);
      for (const ground of ['--wr-oxendrup-page', '--wr-oxendrup-card', '--wr-oxendrup-sunk']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(ink[scheme], under[scheme]), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('engraves a coloured button at rest, under the pointer and under a press', () => {
    for (const role of ROLES) {
      const on = `var(--wr-color-${role}-contrast)`;
      const fills = setting(`.wr-btn--${role}`, '--wr-btn-bg')
        .map(set => set.get('--wr-btn-bg') ?? '')
        .filter(value => value.includes('gradient'));
      expect(fills, role).toContain(`${engraving(on)}, var(--wr-color-${role})`);
      expect(fills, role).toContain(`${engraving(on)}, var(--wr-color-${role}-dark)`);
      expect(fills, role).toContain(`${engraving(on)}, var(--wr-color-${role}-darker)`);
    }
  });

  it('draws no line of the engraving stronger than 18%', () => {
    let seen = 0;
    for (const rule of themed) {
      for (const [property, value] of declarations(rule.body)) {
        if (!value.includes('repeating-radial-gradient(circle at 14% -190%')) continue;
        seen++;
        for (const [, share] of value.matchAll(
          /repeating-radial-gradient\(circle at 14% -190%, color-mix\(in srgb, [^,]+ (\d+)%/g
        )) {
          expect(Number(share), `${rule.selector} ${property}`).toBeLessThanOrEqual(18);
        }
      }
    }
    expect(seen).toBeGreaterThan(10);
  });

  it('engraves the switch that is on, the chosen segment, the chosen day and the current row', () => {
    const on = 'var(--wr-color-primary-contrast)';
    const fill = `${engraving(on)}, var(--wr-color-primary)`;
    expect(themeOf('.wr-switch').get('--wr-switch-bg-checked')).toBe(fill);
    expect(themeOf('.wr-segmented').get('--wr-segmented-selected-bg')).toBe(fill);
    expect(themeOf('.wr-calendar').get('--wr-calendar-selected-bg')).toBe(fill);
    expect(themeOf('.wr-sidebar__row').get('--wr-sidebar-row-active-bg')).toBe(fill);
  });

  /** A selector with every `:not(…)` cut out, nested ones too. */
  const positive = (selector: string): string => {
    let out = '';
    let skip = 0;
    for (let i = 0; i < selector.length; i++) {
      if (skip === 0 && selector.startsWith(':not(', i)) {
        skip = 1;
        i += 4;
      } else if (skip > 0) {
        if (selector[i] === '(') skip++;
        else if (selector[i] === ')') skip--;
      } else out += selector[i];
    }
    return out;
  };

  it('leaves small fills and what is disabled flat', () => {
    const flat = [
      '--wr-checkbox-checked-bg',
      '--wr-radio-checked-bg',
      '--wr-tag-bg',
      '--wr-badge-bg',
      '--wr-avatar-bg',
      '--wr-pagination-active-bg',
      '--wr-btn-disabled-bg',
      '--wr-switch-disabled-bg',
    ];
    for (const rule of themed) {
      const set = declarations(rule.body);
      for (const hook of flat) {
        expect(set.get(hook) ?? '', `${rule.selector} ${hook}`).not.toContain('repeating-radial-gradient');
      }
      if (positive(rule.selector).includes('disabled')) {
        for (const [property, value] of set) {
          expect(value, `${rule.selector} ${property}`).not.toContain('repeating-radial-gradient');
        }
      }
    }
  });

  it('joins steps with the braid, and turns it under :dir(rtl)', () => {
    const line = themeOf('.wr-stepper');
    expect(line.get('--wr-stepper-connector-image')).toBe(braid(REST));
    const done = themeOf('.wr-stepper .wr-stepper__header--completed .wr-stepper__connector');
    expect(done.get('--wr-stepper-connector-image')).toBe(braid('var(--wr-color-primary)'));
    // The component lays its accent under the image of a finished step.
    expect(done.get('--wr-stepper-accent')).toBe('transparent');
    const turned = setting(':dir(rtl)', '--wr-stepper-connector-image').map(set =>
      set.get('--wr-stepper-connector-image')
    );
    expect(turned).toContain(braid(REST, 'right'));
    expect(turned).toContain(braid('var(--wr-color-primary)', 'right'));
  });

  it('draws a plain 3px line between steps that stand on their side', () => {
    const upright = themeOf('.wr-stepper.wr-stepper--vertical .wr-stepper__connector');
    expect(upright.get('--wr-stepper-connector-image')).toBe('none');
    expect(upright.get('--wr-stepper-connector-width')).toBe('3px');
    // A row of `responsive` turns in a narrow container, which only a query sees.
    const narrow = themed.filter(
      rule =>
        rule.media &&
        rule.selector.includes('.wr-stepper--responsive') &&
        rule.selector.endsWith('.wr-stepper__connector')
    );
    expect(narrow.length).toBeGreaterThan(0);
    for (const rule of narrow) expect(declarations(rule.body).get('--wr-stepper-connector-image')).toBe('none');
  });

  it('fills a progress bar with the braid, and a thin one plainly', () => {
    const on = 'color-mix(in srgb, var(--wr-color-primary-contrast) 55%, transparent)';
    const bar = themeOf('.wr-progress');
    expect(bar.get('--wr-progress-height')).toBe('14px');
    expect(bar.get('--wr-progress-bar')).toBe(`${braid(on)}, var(--wr-color-primary)`);
    expect(themeOf('.wr-progress:dir(rtl)').get('--wr-progress-bar')).toBe(
      `${braid(on, 'right')}, var(--wr-color-primary)`
    );
    const thin = themeOf('.wr-progress:is(.wr-progress--sm, [size=sm])');
    expect(thin.get('--wr-progress-bar')).toBe('var(--wr-color-primary)');
    expect(thin.get('--wr-progress-height')).toBe('6px');
  });

  it('crowns a dialog with the braid, in the colour of danger when it asks to remove', () => {
    const panels = setting('.wr-dialog-panel', '--wr-dialog-bg');
    expect(panels.length).toBeGreaterThan(0);
    const grounds = panels.map(set => set.get('--wr-dialog-bg') ?? '');
    expect(grounds.some(value => value.includes('var(--wr-color-primary) 93% 98%'))).toBe(true);
    expect(grounds.some(value => value.includes('var(--wr-color-danger) 93% 98%'))).toBe(true);
    const danger = themed.filter(rule => rule.selector.includes('wr-dialog-confirm__icon--danger'));
    expect(danger.length).toBeGreaterThan(0);
    // A full-screen panel and one with neither a title nor a body keep a plain ground.
    const crowned = themed.filter(rule =>
      (declarations(rule.body).get('--wr-dialog-bg') ?? '').includes('radial-gradient')
    );
    for (const rule of crowned) {
      expect(rule.selector, rule.selector).toContain('fullscreen');
      expect(rule.selector, rule.selector).toContain(':has(');
    }
  });

  it.each([
    ['success', 3],
    ['warning', 2],
    ['info', 1],
  ])('signs a %s tag and alert with %i dots', (role, dots) => {
    const ink = `var(--wr-color-${role}-ink)`;
    const count = (value: string): number => value.split(`radial-gradient(circle at`).length - 1;
    const tags = setting(`.wr-tag--${role}`, '--wr-tag-mark-color').map(set => set.get('--wr-tag-mark-color') ?? '');
    expect(tags.length).toBeGreaterThan(0);
    for (const value of tags) {
      expect(count(value)).toBe(dots);
      expect(value).toContain(ink);
    }
    const alerts = setting(`.wr-alert--${role}`, '--wr-alert-icon-bg').map(set => set.get('--wr-alert-icon-bg') ?? '');
    expect(alerts.length).toBeGreaterThan(0);
    for (const value of alerts) expect(count(value)).toBe(dots);
  });

  it('leaves the sign to the icon or the spinner a tag has', () => {
    for (const role of ['success', 'warning', 'danger', 'info']) {
      const marks = themed.filter(
        rule => rule.selector.includes(`.wr-tag--${role}`) && rule.selector.includes(':has(> .wr-tag__adornment)')
      );
      expect(marks.map(rule => declarations(rule.body).get('--wr-tag-mark'))).toEqual(['none']);
    }
  });

  it('signs danger with a bar', () => {
    const tags = setting('.wr-tag--danger', '--wr-tag-mark-color').map(set => set.get('--wr-tag-mark-color') ?? '');
    expect(tags.length).toBeGreaterThan(0);
    for (const value of tags)
      expect(value).toMatch(/^linear-gradient\(var\(--wr-color-danger-ink\), var\(--wr-color-danger-ink\)\)/);
    const alerts = setting('.wr-alert--danger', '--wr-alert-icon-bg').map(set => set.get('--wr-alert-icon-bg') ?? '');
    expect(alerts.length).toBeGreaterThan(0);
    for (const value of alerts) expect(value).toMatch(/^linear-gradient\(/);
  });

  it('leaves the icon an alert was given, which is no built-in sign', () => {
    for (const rule of themed) {
      if (!declarations(rule.body).has('--wr-alert-icon-bg')) continue;
      expect(rule.selector, rule.selector).toContain('svg.wr-alert__icon');
    }
  });

  it('rings a control with 3px two away, and a field with 3px over its border', () => {
    expect(root.get('--wr-focus-ring-width')).toBe('3px');
    expect(root.get('--wr-focus-ring-offset')).toBe('2px');
    expect(root.get('--wr-focus-ring-color')).toBe(FOCUS);
    expect(root.get('--wr-oxendrup-edge-focus')).toBe(FOCUS);
    expect(root.get('--wr-oxendrup-ring-focus')).toBe(`0 0 0 2px ${FOCUS}`);
    const input = themeOf('.wr-input:focus:not(:disabled)');
    expect(input.get('--wr-input-border')).toBe('var(--wr-oxendrup-edge-focus)');
    expect(input.get('--wr-input-shadow')).toBe('var(--wr-oxendrup-ring-focus)');
  });

  it('keeps the 2px line of a wrong field inside the ring', () => {
    const wrong = setting('.wr-form-field--invalid', '--wr-oxendrup-ring-focus').map(set =>
      set.get('--wr-oxendrup-ring-focus')
    );
    expect(wrong.length).toBeGreaterThan(0);
    for (const value of wrong) {
      expect(value).toBe(`inset 0 0 0 1px var(--wr-color-danger-ink), 0 0 0 3px ${FOCUS}`);
    }
    const rest = setting('.wr-form-field--invalid', '--wr-oxendrup-ring').map(set => set.get('--wr-oxendrup-ring'));
    for (const value of rest) expect(value).toBe('inset 0 0 0 1px var(--wr-color-danger-ink)');
  });

  it('parts breadcrumbs with a 6px dot and tabs by 22px over a 3px bar', () => {
    const crumbs = themeOf('.wr-breadcrumbs');
    expect(crumbs.get('--wr-breadcrumbs-separator-width')).toBe('6px');
    expect(crumbs.get('--wr-breadcrumbs-separator-height')).toBe('6px');
    const tabs = themeOf('.wr-tabs');
    expect(tabs.get('--wr-tabs-strip-gap')).toBe('1.375rem');
    expect(tabs.get('--wr-tabs-indicator-width')).toBe('3px');
  });

  it('squares a bar, rules it with upright hairs and parts a stack by 2px', () => {
    expect(root.get('--wr-chart-bar-radius')).toBe('0px');
    const chart = themeOf('.wr-bar-chart');
    expect(chart.get('--wr-bar-chart-bar-image')).toMatch(/^repeating-linear-gradient\(90deg, /);
    const piles = setting('.wr-bar-chart', '--wr-bar-chart-bar-shadow').map(
      set => set.get('--wr-bar-chart-bar-shadow') ?? ''
    );
    expect(piles.some(value => value.includes('2px'))).toBe(true);
    expect(themeOf('.wr-line-chart').get('--wr-line-chart-line-width')).toBe('3px');
  });

  it('draws text in the ink and a hairline in the line, never in a ramp step', () => {
    expect(root.get('--wr-color-on-surface')).toBe(INK);
    expect(root.get('--wr-border-base')).toBe(LINE);
    for (const rule of themed) {
      if (rule.selector === SCOPE) continue;
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toMatch(/var\(--wr-color-gray-\d/);
      }
    }
  });

  it('retunes the inks for prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    const inks = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) inks.set(property, value);
    for (const role of ROLES) {
      const pair = PAIR.exec(inks.get(`--wr-color-${role}-ink`) ?? '');
      expect(pair, role).not.toBeNull();
      const page = colours('--wr-oxendrup-page');
      expect(contrast(pair?.[1] ?? '', page[0]), `${role} light`).toBeGreaterThanOrEqual(7);
      expect(contrast(pair?.[2] ?? '', page[1]), `${role} dark`).toBeGreaterThanOrEqual(7);
    }
  });
});
