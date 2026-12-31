import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `chaudring` theme, read from COMPILED CSS. It brings the hooks of a wide
 * switch thumb, of the plate of a day and of a crumb, and of the ground of a
 * row of a menu and of a list, each drawing nothing new by default.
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

describe('chaudring theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('chaudring');

  const INK = 'var(--wr-chaudring-ink)';
  const LINE = 'var(--wr-chaudring-line)';
  const HAIR = 'var(--wr-chaudring-hair)';
  const FOCUS = 'var(--wr-chaudring-focus)';
  const GLOSS = 'var(--wr-chaudring-gloss)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;
  const MATERIALS = ['gloss', 'sheen', 'glint', 'ball', 'bar-gloss', 'dock-gloss', 'pinstripe'];
  const NIGHTS = ':is(.wr-toast, .wr-tooltip:not(.wr-chart-tooltip), .wr-alert.wr-alert--offline)';
  const QUESTION = '.wr-dialog-panel:is([role=alertdialog], :has(.wr-dialog-confirm))';
  const ACT = 'linear-gradient(#2a70d8, #1755bd)';
  const RULED = `linear-gradient(${HAIR}, ${HAIR}) top/100% 1px no-repeat`;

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

  /** What the theme sets on the root under `prefers-contrast: more`. */
  const more = new Map<string, string>(
    themed.filter(rule => rule.media && rule.selector === SCOPE).flatMap(rule => [...declarations(rule.body)])
  );

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/chaudring']).toEqual({ sass: './themes/chaudring/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-chaudring', '1']]);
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
    expect(root.get('--wr-chaudring-page')).toBe('light-dark(#c9ced6, #0b0c0e)');
    expect(root.get('--wr-chaudring-card')).toBe('light-dark(#ffffff, #1f2125)');
    expect(root.get('--wr-chaudring-sunk')).toBe('light-dark(#e9ebef, #2a2d32)');
    expect(root.get('--wr-chaudring-ink')).toBe('light-dark(#0c0d0f, #f4f5f7)');
    expect(root.get('--wr-chaudring-muted')).toBe('light-dark(#46505f, #a7adb8)');
    expect(root.get('--wr-chaudring-line')).toBe('light-dark(#a5abb5, #5a5f69)');
    expect(root.get('--wr-chaudring-hair')).toBe('light-dark(#d5d8dd, #34373d)');
    expect(root.get('--wr-chaudring-focus')).toBe('light-dark(#1c5fcb, #8cb8ff)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#1c5fcb, #5b9bff)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#a3101a, #ff7d78)');
    expect(root.get('--wr-color-warning')).toBe('light-dark(#e88a00, #ffbe4a)');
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
        if (property.startsWith('--wr-chaudring-')) known.add(property);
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
    const source = readFileSync(join(LIB, 'themes', 'chaudring', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("'Helvetica Neue', helvetica, 'Segoe UI', arial, sans-serif");
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'chaudring', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Bas Ording and Imran Chaudhri');
    expect(source.match(/ording/gi)).toHaveLength(1);
    expect(source.match(/chaudhri/gi)).toHaveLength(1);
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
      }
    }
  });

  it.each(ROLES)('keeps the ink of %s readable on the page, a card, what is sunk and its tint', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of [
      '--wr-chaudring-page',
      '--wr-chaudring-card',
      '--wr-chaudring-sunk',
      `--wr-color-${role}-soft`,
    ]) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text and muted text readable on every ground', () => {
    for (const text of ['--wr-chaudring-ink', '--wr-chaudring-muted']) {
      const ink = colours(text);
      for (const ground of ['--wr-chaudring-page', '--wr-chaudring-card', '--wr-chaudring-sunk']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(ink[scheme], under[scheme]), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  describe('a material', () => {
    it.each(MATERIALS)('draws %s as an image, and drops it under prefers-contrast: more', name => {
      expect(root.get(`--wr-chaudring-${name}`)).toMatch(/gradient\(/);
      expect(more.get(`--wr-chaudring-${name}`)).toBe('none');
    });

    it.each(ROLES)('lays the gloss over the fill of a %s button, at rest and under the pointer', role => {
      const fills = setting(`.wr-btn--${role}`, '--wr-btn-bg').map(set => set.get('--wr-btn-bg'));
      expect(fills).toContain(`${GLOSS}, var(--wr-color-${role})`);
      expect(fills).toContain(`${GLOSS}, var(--wr-color-${role}-dark)`);
      // A press is flat: the key is down.
      expect(fills).toContain(`var(--wr-color-${role}-darker)`);
    });

    it('draws a plain button as paper, lighter at the top, and turns it over under a press', () => {
      expect(root.get('--wr-chaudring-paper')).toBe(
        'linear-gradient(light-dark(#ffffff, #3b3f47), light-dark(#e4e7ec, #282b31))'
      );
      expect(root.get('--wr-chaudring-paper-press')).toBe(
        'linear-gradient(light-dark(#c9cfd9, #24272c), light-dark(#dfe3ea, #33373e))'
      );
      const fills = setting('.wr-btn', '--wr-btn-bg').map(set => set.get('--wr-btn-bg'));
      for (const state of ['paper', 'paper-hover', 'paper-press']) {
        expect(fills).toContain(`var(--wr-chaudring-${state})`);
      }
    });

    it('rules the page of a layout with the pinstripe over its colour', () => {
      const layout = setting('.wr-layout', '--wr-layout-bg').map(set => set.get('--wr-layout-bg'));
      expect(layout).toContain('var(--wr-chaudring-pinstripe), var(--wr-chaudring-page)');
    });
  });

  describe('a region', () => {
    it('is dark in both schemes for a toast, a tooltip and the offline message', () => {
      const night = themeOf(NIGHTS);
      // Dark in the light scheme, and lifted off the page in the dark one.
      expect(night.get('--wr-chaudring-page')).toBe('light-dark(#15171b, #3a3e46)');
      expect(night.get('--wr-chaudring-ink')).toBe('#ffffff');
      expect(night.get('--wr-chaudring-muted')).toBe('#d2d6dd');
      for (const ground of ['#15171b', '#3a3e46']) {
        expect(contrast('#ffffff', ground)).toBeGreaterThanOrEqual(7);
        expect(contrast('#d2d6dd', ground)).toBeGreaterThanOrEqual(7);
      }
    });

    it('is a navy window with a white rim for a question, in both schemes', () => {
      const window = themeOf(QUESTION);
      expect(window.get('--wr-dialog-bg')).toBe(
        'radial-gradient(65% 26px at 50% 0, #ffffff38 98%, transparent), linear-gradient(#22386b, #15264d)'
      );
      expect(window.get('--wr-dialog-color')).toBe('#ffffff');
      expect(window.get('--wr-dialog-radius')).toBe('18px');
      expect(window.get('--wr-dialog-shadow')).toContain('inset 0 0 0 1px #ffffffd9');
      for (const stop of ['#22386b', '#15264d']) expect(contrast('#ffffff', stop)).toBeGreaterThanOrEqual(7);
      // The shine at its top is a material too.
      const plain = setting(QUESTION, '--wr-dialog-bg').map(set => set.get('--wr-dialog-bg'));
      expect(plain).toContain('linear-gradient(#22386b, #15264d)');
    });
  });

  describe('a switch', () => {
    it('is a track of 76 by 29 with a thumb wider than tall, at every size', () => {
      const rest = themeOf('.wr-switch');
      expect(rest.get('--wr-switch-track-width')).toBe('4.75rem');
      expect(rest.get('--wr-switch-track-height')).toBe('1.8125rem');
      expect(rest.get('--wr-switch-thumb-size')).toBe('1.6875rem');
      expect(rest.get('--wr-switch-thumb-width')).toBe('2.25rem');
      for (const [size, width] of [
        ['sm', '1.75rem'],
        ['lg', '2.75rem'],
      ]) {
        expect(themeOf(`.wr-switch:is(.wr-switch--${size}, [size=${size}])`).get('--wr-switch-thumb-width')).toBe(
          width
        );
      }
    });

    it('prints a ring where it is off and a bar where it is on, under both ends of the track', () => {
      const off = themeOf('.wr-switch').get('--wr-switch-bg') ?? '';
      expect(off.split('radial-gradient(circle at').length - 1).toBe(2);
      const on = setting('.wr-switch.wr-switch--checked', '--wr-switch-bg').map(set => set.get('--wr-switch-bg') ?? '');
      expect(on).toHaveLength(1);
      expect(on[0].split('3px 11px no-repeat').length - 1).toBe(2);
      expect(on[0].endsWith(`${GLOSS}, var(--wr-color-primary)`)).toBe(true);
    });
  });

  describe('a field', () => {
    it('is sunk: a line and a shade inside its top edge', () => {
      expect(root.get('--wr-chaudring-ring')).toContain('inset 0 2px 3px var(--wr-chaudring-sink)');
      const input = themeOf('.wr-input');
      expect(input.get('--wr-input-bg')).toBe('var(--wr-chaudring-card)');
      expect(input.get('--wr-input-border')).toBe('var(--wr-chaudring-field-edge)');
      expect(input.get('--wr-input-shadow')).toBe('var(--wr-chaudring-ring)');
      // A border of another width would move the text.
      for (const rule of themed) {
        expect(declarations(rule.body).has('--wr-input-border-width'), rule.selector).toBe(false);
      }
    });

    it('takes the focus colour on its line at work, and a ring of 3px elsewhere', () => {
      expect(root.get('--wr-focus-ring-width')).toBe('3px');
      expect(root.get('--wr-focus-ring-offset')).toBe('2px');
      expect(root.get('--wr-focus-ring-color')).toBe(FOCUS);
      const input = themeOf('.wr-input:focus:not(:disabled)');
      expect(input.get('--wr-input-border')).toBe('var(--wr-chaudring-field-edge-focus)');
      expect(input.get('--wr-input-shadow')).toBe('var(--wr-chaudring-ring-focus)');
    });

    it('keeps the line of a wrong value inside the ring, and deepens it under the pointer', () => {
      const wrong = 'var(--wr-color-danger-ink)';
      const sink = 'inset 0 2px 3px var(--wr-chaudring-sink)';
      const focused = setting('.wr-form-field--invalid', '--wr-chaudring-ring-focus').map(set =>
        set.get('--wr-chaudring-ring-focus')
      );
      expect(focused.length).toBeGreaterThan(0);
      for (const value of focused) expect(value).toBe(`inset 0 0 0 1px ${wrong}, ${sink}, 0 0 0 3px ${FOCUS}`);
      const rest = setting('.wr-form-field--invalid', '--wr-chaudring-ring').map(set => set.get('--wr-chaudring-ring'));
      expect(rest.length).toBeGreaterThan(0);
      for (const value of rest) expect(value).toBe(`inset 0 0 0 1px ${wrong}, ${sink}`);
      const live = setting('.wr-form-field--invalid', '--wr-chaudring-field-edge-hover').map(set =>
        set.get('--wr-chaudring-field-edge-hover')
      );
      expect(live.length).toBeGreaterThan(0);
      for (const value of live) expect(value).toBe(`color-mix(in oklab, ${wrong}, var(--wr-chaudring-deep) 26%)`);
    });
  });

  describe('a calendar', () => {
    it('draws a day as a plate with a light and a dark edge, mirrored for rtl', () => {
      const month = themeOf('.wr-calendar');
      expect(month.get('--wr-calendar-day-bg')).toMatch(/^linear-gradient\(light-dark\(/);
      expect(month.get('--wr-calendar-day-shadow')).toBe(
        'inset -1px -1px 0 light-dark(#b4bbc6, #0d0e10), inset 1px 1px 0 light-dark(#ffffff, #33373e)'
      );
      expect(themeOf('.wr-calendar:dir(rtl)').get('--wr-calendar-day-shadow')).toBe(
        'inset 1px -1px 0 light-dark(#b4bbc6, #0d0e10), inset -1px 1px 0 light-dark(#ffffff, #33373e)'
      );
      expect(month.get('--wr-calendar-day-outside-bg')).toBe('light-dark(#dcdfe5, #1c1e22)');
      expect(month.get('--wr-calendar-cell-font-weight')).toBe('700');
      expect(month.get('--wr-calendar-overflow')).toBe('clip');
    });
  });

  it('puts the ball of a tag under a sign it brings, unless the tag is a pill', () => {
    const [md, sm, lg] = setting('> .wr-icon.wr-tag__adornment', '--wr-tag-icon-size');
    expect(md.get('--wr-tag-icon-bg')).toBe('var(--wr-chaudring-ball), var(--wr-chaudring-kind)');
    expect(md.get('--wr-tag-icon-color')).toBe('var(--wr-chaudring-on-kind)');
    expect([sm, md, lg].map(set => set.get('--wr-tag-icon-size'))).toEqual(['0.5rem', '0.625rem', '0.75rem']);
    expect(
      themed.filter(rule => rule.selector.includes('.wr-tag__adornment') && rule.body.includes('--wr-tag-icon-bg'))
        .length
    ).toBe(1);
    for (const role of ROLES) {
      const [kind] = setting(`.wr-tag--${role}`, '--wr-chaudring-on-kind');
      expect(kind.get('--wr-chaudring-on-kind')).toBe(`var(--wr-color-${role}-contrast)`);
    }
  });

  it('raises a tag without a box to the line of the words in a row of a table', () => {
    const [cell] = setting('.wr-table__td .wr-tag:not(', '--wr-tag-label-shift');
    expect(cell.get('--wr-tag-label-shift')).toBe('-0.5px');
  });

  describe('a crumb', () => {
    it('is a slate plate with a point at its start, mirrored for rtl', () => {
      const trail = themeOf('.wr-breadcrumbs');
      const mirrored = themeOf('.wr-breadcrumbs:dir(rtl)');
      expect(trail.get('--wr-breadcrumbs-link-bg')).toContain('to bottom right');
      expect(mirrored.get('--wr-breadcrumbs-link-bg')).toContain('to bottom left');
      expect(trail.get('--wr-breadcrumbs-link-padding')).toBe('0.4375rem 0.75rem 0.4375rem 1.25rem');
      expect(mirrored.get('--wr-breadcrumbs-link-padding')).toBe('0.4375rem 1.25rem 0.4375rem 0.75rem');
      for (const stop of ['#5e7392', '#4b6080', '#4a5464', '#333b48']) {
        expect(contrast('#ffffff', stop), stop).toBeGreaterThanOrEqual(4.5);
      }
    });

    it('without a link is parted from the next by a stroke', () => {
      const [after] = setting(
        '.wr-breadcrumbs__item:not(:has(> .wr-breadcrumbs__link)) + .wr-breadcrumbs__item',
        '--wr-breadcrumbs-separator-bg'
      );
      expect(after.get('--wr-breadcrumbs-separator-width')).toBe('13px');
      expect(after.get('--wr-breadcrumbs-separator-bg')).toContain('linear-gradient(105deg');
    });
  });

  describe('a row', () => {
    it('of a menu is bold under a hairline, and the first has none', () => {
      const item = themeOf('.wr-dropdown-item');
      expect(item.get('--wr-dropdown-item-font-weight')).toBe('700');
      expect(item.get('--wr-dropdown-item-bg')).toBe(RULED);
      expect(themeOf('.wr-dropdown-item:first-child').get('--wr-dropdown-item-bg')).toBe('transparent');
    });

    it('of a menu on a right click is the same', () => {
      const item = themeOf('.wr-context-menu-item');
      expect(item.get('--wr-context-menu-item-font-weight')).toBe('700');
      expect(item.get('--wr-context-menu-item-bg')).toBe(RULED);
      expect(themeOf('.wr-context-menu-item:first-child').get('--wr-context-menu-item-bg')).toBe('transparent');
    });

    it.each(['dropdown', 'context-menu'])('after a divider of a %s draws no second line', menu => {
      expect(themeOf(`.wr-${menu}-divider + .wr-${menu}-item`).get(`--wr-${menu}-item-bg`)).toBe('transparent');
    });

    it('of a panel of options is under a hairline too', () => {
      expect(themeOf('.wr-option').get('--wr-option-bg')).toBe(RULED);
      expect(themeOf('.wr-option:first-child').get('--wr-option-bg')).toBe('transparent');
    });

    it('of a list is a bold word on the card', () => {
      expect(themeOf('.wr-list').get('--wr-list-body-font-weight')).toBe('700');
      expect(themeOf('.wr-list.wr-list--bordered').get('--wr-list-bg')).toBe('var(--wr-chaudring-card)');
    });

    it('under the pointer is blue with a white word, and a removal is red', () => {
      expect(themeOf('.wr-dropdown-item').get('--wr-dropdown-item-bg-hover')).toBe(ACT);
      for (const stop of ['#2a70d8', '#1755bd', '#c4161f', '#a3101a']) {
        expect(contrast('#ffffff', stop), stop).toBeGreaterThanOrEqual(4.5);
      }
      const removal = setting('.wr-dropdown-item--danger', '--wr-dropdown-item-bg-hover').map(set =>
        set.get('--wr-dropdown-item-bg-hover')
      );
      expect(removal).toContain('linear-gradient(#c4161f, #a3101a)');
    });
  });

  it.each([
    ['dialog', '--wr-dialog-confirm-align', 'start', 'text-align'],
    ['dialog', '--wr-dialog-confirm-btn-flex', '0 1 auto', 'flex'],
    ['switch', '--wr-switch-thumb-width', 'var(--wr-switch-thumb-size)', 'width'],
    ['breadcrumbs', '--wr-breadcrumbs-link-bg', 'transparent', 'background'],
    ['breadcrumbs', '--wr-breadcrumbs-link-padding', '0', 'padding'],
    ['breadcrumbs', '--wr-breadcrumbs-link-font-weight', 'inherit', 'font-weight'],
    ['badge', '--wr-tag-icon-color', 'inherit', 'color'],
    ['badge', '--wr-tag-icon-bg', 'transparent', 'background'],
    ['badge', '--wr-tag-icon-border', '0', 'border'],
    ['badge', '--wr-tag-icon-radius', '0', 'border-radius'],
    ['badge', '--wr-tag-icon-padding', '0', 'padding'],
    ['calendar', '--wr-calendar-day-bg', 'transparent', 'background'],
    ['calendar', '--wr-calendar-day-shadow', 'none', 'box-shadow'],
    ['calendar', '--wr-calendar-cell-font-weight', 'inherit', 'font-weight'],
    ['calendar', '--wr-calendar-overflow', 'visible', 'overflow'],
    ['dropdown', '--wr-dropdown-item-bg', 'transparent', 'background'],
    ['dropdown', '--wr-dropdown-item-font-weight', 'inherit', 'font-weight'],
    ['select', '--wr-option-bg', 'transparent', 'background'],
    ['context-menu', '--wr-context-menu-item-bg', 'transparent', 'background'],
    ['context-menu', '--wr-context-menu-item-font-weight', 'inherit', 'font-weight'],
    ['list', '--wr-list-body-font-weight', 'inherit', 'font-weight'],
    ['bottom-nav', '--wr-bottom-nav-item-current-bg', 'transparent', 'background'],
    ['bottom-nav', '--wr-bottom-nav-item-radius', '0', 'border-radius'],
    ['bottom-nav', '--wr-bottom-nav-item-margin', '0', 'margin'],
  ])('adds to %s the hook %s, which draws nothing new by default', (entry, hook, value, property) => {
    const own = sheet(entry);
    const declared = own.map(rule => declarations(rule.body).get(hook)).filter(Boolean);
    expect(declared).toEqual([value]);
    const read = own.filter(rule => declarations(rule.body).get(property) === `var(${hook})`);
    expect(read.length).toBeGreaterThan(0);
  });

  it('adds a ground to a day outside the month, which is the ground of a day by default', () => {
    const own = sheet('calendar');
    expect(own.map(rule => declarations(rule.body).get('--wr-calendar-day-outside-bg')).filter(Boolean)).toEqual([
      'initial',
    ]);
    const read = own.filter(
      rule =>
        declarations(rule.body).get('background') === 'var(--wr-calendar-day-outside-bg, var(--wr-calendar-day-bg))'
    );
    expect(read).toHaveLength(1);
    expect(read[0].selector).toContain('--out-of-month');
  });

  it('moves a wide thumb to the far end of the track when the switch is on', () => {
    const on = sheet('switch').filter(rule =>
      (declarations(rule.body).get('inset-inline-start') ?? '').includes('var(--wr-switch-thumb-width)')
    );
    expect(on.length).toBeGreaterThan(0);
  });

  it('keeps the fill of an avatar under the gloss in a group, where the fill is an image', () => {
    const grouped = themeOf('.wr-avatar-group > .wr-avatar:not(.wr-avatar--loaded, .wr-avatar-group__more)');
    expect(grouped.get('--wr-avatar-image')).toBe(
      `${GLOSS}, linear-gradient(var(--wr-avatar-bg), var(--wr-avatar-bg))`
    );
  });

  it('sinks the totals, the pager and the toolbar of a table, which read the ground of its head', () => {
    const head = themeOf('.wr-table').get('--wr-table-head-bg') ?? '';
    const pair = PAIR.exec(head);
    expect(pair, head).not.toBeNull();
    for (const stop of [pair?.[1] ?? '', pair?.[2] ?? ''])
      expect(contrast('#ffffff', stop)).toBeGreaterThanOrEqual(4.5);
    const rest = themeOf('.wr-table :is(.wr-table__foot-cell, .wr-table__pager, .wr-table__toolbar)');
    expect(rest.get('--wr-table-head-bg')).toBe('var(--wr-chaudring-sunk)');
  });

  it('gives every series a colour that is told from the ground of both schemes', () => {
    const grounds = colours('--wr-chaudring-page');
    const cards = colours('--wr-chaudring-card');
    for (let series = 1; series <= 7; series++) {
      const colour = colours(`--wr-chart-${series}`);
      for (const scheme of [0, 1]) {
        expect(contrast(colour[scheme], cards[scheme]), `chart-${series} ${scheme}`).toBeGreaterThanOrEqual(3);
      }
      expect(contrast(colour[1], grounds[1]), `chart-${series} dark page`).toBeGreaterThanOrEqual(3);
    }
    expect(root.get('--wr-chart-bar-radius')).toBe('4px');
  });

  it('draws text in the ink and a line in the line', () => {
    expect(root.get('--wr-color-on-surface')).toBe(INK);
    expect(root.get('--wr-border-base')).toBe(LINE);
    expect(root.get('--wr-border-subtle')).toBe(HAIR);
  });

  it('retunes the inks and the lines for prefers-contrast: more', () => {
    expect(more.get('--wr-chaudring-muted')).toBe('light-dark(#323943, #b6bbc4)');
    expect(more.get('--wr-chaudring-line')).toBe('light-dark(#4f5258, #94989f)');
    expect(more.get('--wr-chaudring-hair')).toBe('light-dark(#6b6d71, #7b7d82)');
    for (const role of ROLES) {
      const pair = PAIR.exec(more.get(`--wr-color-${role}-ink`) ?? '');
      expect(pair, role).not.toBeNull();
      for (const ground of [
        '--wr-chaudring-page',
        '--wr-chaudring-card',
        '--wr-chaudring-sunk',
        `--wr-color-${role}-soft`,
      ]) {
        const under = colours(ground);
        expect(contrast(pair?.[1] ?? '', under[0]), `${role} on ${ground} light`).toBeGreaterThanOrEqual(7);
        expect(contrast(pair?.[2] ?? '', under[1]), `${role} on ${ground} dark`).toBeGreaterThanOrEqual(7);
      }
    }
  });
});
