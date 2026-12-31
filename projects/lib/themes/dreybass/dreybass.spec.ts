import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, LIB } from '../../spec-sass';
import { declarations, rules, selectors, sheet, strip, themeSheet } from '../spec-theme';

/**
 * The `dreybass` theme, read from COMPILED CSS. It brings three hooks, each
 * `none` by default: where a button stands at rest, and a line round a chip of
 * a select and of a tree select.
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

describe('dreybass theme', { timeout: COMPILE_TIMEOUT }, () => {
  const { scope: SCOPE, all, themed, root, of: themeOf } = themeSheet('dreybass');

  const INK = 'var(--wr-dreybass-ink)';
  const LINE = 'var(--wr-dreybass-line)';
  const HAIR = 'var(--wr-dreybass-hair)';
  const FOCUS = 'var(--wr-dreybass-focus)';
  const BLUE = 'var(--wr-dreybass-blue)';
  const OCHRE = 'var(--wr-dreybass-ochre)';
  const ROLES = ['primary', 'success', 'warning', 'danger', 'info'];
  const PAIR = /^light-dark\((#[0-9a-f]{6}), (#[0-9a-f]{6})\)$/;
  const PANEL = ['#2f2c29', '#0f0d0b'];
  const ON_PANEL = '#f6f0e4';
  const PANELS =
    ':is(.wr-sidebar, .wr-segmented, .wr-toast, .wr-tooltip:not(.wr-chart-tooltip), .wr-alert.wr-alert--offline)';

  /** The two stripes, as the theme spells them. */
  const stripes = (a: number, g: number, b: number, wide = BLUE, narrow = OCHRE, turn = '180deg'): string =>
    `linear-gradient(${turn}, ${wide} 0 ${a}px, transparent 0 ${a + g}px, ${narrow} 0 ${a + g + b}px, transparent 0)`;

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

  /** What the theme sets on the panel, outside any at-rule. */
  const panel = new Map<string, string>(
    themed
      .filter(rule => !rule.media && rule.selector === `${SCOPE} ${PANELS}`)
      .flatMap(rule => [...declarations(rule.body)])
  );

  it('is published as a stylesheet-only subpath', () => {
    const manifest = JSON.parse(readFileSync(join(LIB, 'package.json'), 'utf8')) as {
      exports: Record<string, unknown>;
    };
    expect(manifest.exports['./themes/dreybass']).toEqual({ sass: './themes/dreybass/_index.scss' });
  });

  it('scopes every rule it adds to the root attribute', () => {
    expect(themed.length).toBeGreaterThan(100);
    for (const rule of themed) {
      for (const part of selectors(rule.selector)) expect(part.startsWith(SCOPE), rule.selector).toBe(true);
    }
    const tokens = rules(strip(compileSass("@use 'theme/styles';"))).map(rule => rule.selector);
    const unscoped = all.filter(rule => !rule.selector.includes('data-wr-theme'));
    expect(unscoped.map(rule => rule.selector)).toEqual([...tokens, ':root']);
    expect([...declarations(unscoped.at(-1)?.body ?? '')]).toEqual([['--wr-loaded-themes-dreybass', '1']]);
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
    expect(root.get('--wr-dreybass-page')).toBe('light-dark(#fbf9f4, #1c1916)');
    expect(root.get('--wr-dreybass-card')).toBe('light-dark(#ffffff, #272320)');
    expect(root.get('--wr-dreybass-sunk')).toBe('light-dark(#f1ebdf, #332d28)');
    expect(root.get('--wr-dreybass-ink')).toBe('light-dark(#201c18, #f4efe6)');
    expect(root.get('--wr-dreybass-muted')).toBe('light-dark(#625a51, #b9afa3)');
    expect(root.get('--wr-dreybass-line')).toBe('light-dark(#978d81, #7b7268)');
    expect(root.get('--wr-dreybass-hair')).toBe('light-dark(#e0d9cd, #3b352f)');
    expect(root.get('--wr-dreybass-focus')).toBe('light-dark(#00629b, #7cc6f2)');
    expect(root.get('--wr-dreybass-blue')).toBe('light-dark(#007cc0, #2a93d5)');
    expect(root.get('--wr-dreybass-ochre')).toBe('light-dark(#cf9022, #d99a2b)');
    expect(root.get('--wr-dreybass-key')).toBe('light-dark(#fbf7ee, #efe7d8)');
    expect(root.get('--wr-color-primary')).toBe('light-dark(#00629b, #5cb8ee)');
    expect(root.get('--wr-color-danger')).toBe('light-dark(#b02a20, #ff8a7a)');
    expect(root.get('--wr-color-warning')).toBe('light-dark(#d99a1f, #f0b440)');
    expect(root.get('--wr-color-success')).toBe('light-dark(#2c6330, #8ccb7c)');
    expect(root.get('--wr-color-info')).toBe('light-dark(#6a3f8f, #cdaaf0)');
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
        if (property.startsWith('--wr-dreybass-')) known.add(property);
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
    const source = readFileSync(join(LIB, 'themes', 'dreybass', '_index.scss'), 'utf8');
    expect(source).not.toMatch(/@font-face|@import|url\(/);
    expect(root.get('--wr-font-family-base')).toBe("'Helvetica Neue', helvetica, 'Segoe UI', arial, sans-serif");
  });

  it('carries its tribute once', () => {
    const source = readFileSync(join(LIB, 'themes', 'dreybass', '_index.scss'), 'utf8');
    expect(source).toContain('A tribute to Henry Dreyfuss and Saul Bass');
    expect(source.match(/dreyfuss/gi)).toHaveLength(1);
    expect(source.match(/\bbass\b/gi)).toHaveLength(1);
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

  it.each(ROLES)('keeps the word of an outlined %s button readable under a press', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    const soft = colours(`--wr-color-${role}-soft`);
    const page = colours('--wr-dreybass-page');
    expect(contrast(ink[0], mix(ink[0], soft[0], 0.1))).toBeGreaterThanOrEqual(4.5);
    expect(contrast(ink[1], mix(page[1], soft[1], 0.4))).toBeGreaterThanOrEqual(4.5);
    const pressed = setting(`.wr-btn--${role}`, '--wr-btn-bg').map(set => set.get('--wr-btn-bg') ?? '');
    expect(pressed).toContain(
      `light-dark(color-mix(in srgb, var(--wr-color-${role}-ink) 10%, var(--wr-color-${role}-soft)), ` +
        `color-mix(in srgb, var(--wr-dreybass-page) 40%, var(--wr-color-${role}-soft)))`
    );
  });

  it.each(ROLES)('keeps the word of a quiet %s button readable under the pointer and a press', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of ['--wr-dreybass-sunk', '--wr-dreybass-hair']) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it.each(ROLES)('keeps the ink of %s readable on the page, a card, what is sunk and its tint', role => {
    const ink = colours(`--wr-color-${role}-ink`);
    for (const ground of [
      '--wr-dreybass-page',
      '--wr-dreybass-card',
      '--wr-dreybass-sunk',
      `--wr-color-${role}-soft`,
    ]) {
      const under = colours(ground);
      for (const scheme of [0, 1]) {
        expect(contrast(ink[scheme], under[scheme]), `${role} on ${ground} ${scheme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('keeps text and muted text readable on every ground', () => {
    for (const text of ['--wr-dreybass-ink', '--wr-dreybass-muted']) {
      const ink = colours(text);
      for (const ground of ['--wr-dreybass-page', '--wr-dreybass-card', '--wr-dreybass-sunk']) {
        const under = colours(ground);
        for (const scheme of [0, 1]) {
          expect(contrast(ink[scheme], under[scheme]), `${text} on ${ground}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    }
  });

  it('gives every role a colour of its own, and keeps ochre out of warning', () => {
    for (const scheme of [0, 1]) {
      const fills = ROLES.map(role => colours(`--wr-color-${role}`)[scheme]);
      expect(new Set(fills).size).toBe(ROLES.length);
      expect(fills).not.toContain(colours('--wr-dreybass-ochre')[scheme]);
      expect(fills).not.toContain(colours('--wr-dreybass-blue')[scheme]);
    }
  });

  describe('the two stripes', () => {
    it('run along a progress, pale where it has not come, with straight ends', () => {
      const bar = themeOf('.wr-progress');
      expect(bar.get('--wr-progress-height')).toBe('15px');
      expect(bar.get('--wr-progress-radius')).toBe('0px');
      expect(bar.get('--wr-dreybass-wide')).toBe(BLUE);
      expect(bar.get('--wr-dreybass-narrow')).toBe(OCHRE);
      expect(bar.get('--wr-progress-track')).toBe(stripes(8, 3, 4, HAIR, HAIR));
      expect(bar.get('--wr-progress-bar')).toBe(
        stripes(8, 3, 4, 'var(--wr-dreybass-wide)', 'var(--wr-dreybass-narrow)')
      );
    });

    it('take the colour of a role other than the main one, both of them', () => {
      for (const role of ['success', 'warning', 'danger', 'info']) {
        const bar = themeOf(`.wr-progress.wr-progress--${role}`);
        expect(bar.get('--wr-dreybass-wide')).toBe(`var(--wr-color-${role})`);
        expect(bar.get('--wr-dreybass-narrow')).toBe(`var(--wr-color-${role})`);
      }
    });

    it('run along a slider, and stand when it does', () => {
      const slider = themeOf('.wr-slider');
      expect(slider.get('--wr-slider-track-height')).toBe('12px');
      expect(slider.get('--wr-slider-track')).toBe(stripes(6, 2, 4, HAIR, HAIR));
      const upright = themeOf('.wr-slider:is(.wr-slider--vertical, [orientation=vertical])');
      expect(upright.get('--wr-slider-track')).toBe(stripes(6, 2, 4, HAIR, HAIR, '90deg'));
      const turned = themeOf('.wr-slider:is(.wr-slider--vertical, [orientation=vertical]):dir(rtl)');
      expect(turned.get('--wr-slider-track')).toBe(stripes(6, 2, 4, HAIR, HAIR, '270deg'));
    });

    it('join steps, in colour after a done one, and leave the ground between them', () => {
      const line = themeOf('.wr-stepper .wr-stepper__connector');
      expect(line.get('--wr-stepper-connector-width')).toBe('14px');
      expect(line.get('--wr-stepper-connector-image')).toBe(stripes(8, 2, 4, HAIR, HAIR));
      expect(themeOf('.wr-stepper').get('--wr-stepper-connector')).toBe('transparent');
      const done = themeOf('.wr-stepper .wr-stepper__header--completed .wr-stepper__connector');
      expect(done.get('--wr-stepper-connector-image')).toBe(stripes(8, 2, 4));
      // The component lays its accent under the image of a finished step.
      expect(done.get('--wr-stepper-accent')).toBe('transparent');
    });

    it('stand between steps on their side, the wide one first, and turn under :dir(rtl)', () => {
      const upright = themeOf('.wr-stepper.wr-stepper--vertical .wr-stepper__connector');
      expect(upright.get('--wr-stepper-connector-width')).toBe('8px');
      expect(upright.get('--wr-stepper-connector-image')).toBe(stripes(5, 1, 2, HAIR, HAIR, '90deg'));
      const done = '.wr-stepper.wr-stepper--vertical .wr-stepper__header--completed .wr-stepper__connector';
      expect(themeOf(done).get('--wr-stepper-connector-image')).toBe(stripes(5, 1, 2, BLUE, OCHRE, '90deg'));
      expect(themeOf(done).get('--wr-stepper-accent')).toBe('transparent');
      const turned = setting('.wr-stepper--vertical:dir(rtl)', '--wr-stepper-connector-image').map(set =>
        set.get('--wr-stepper-connector-image')
      );
      expect(turned).toContain(stripes(5, 1, 2, BLUE, OCHRE, '270deg'));
      expect(turned).toContain(stripes(5, 1, 2, HAIR, HAIR, '270deg'));
      // A row of `responsive` turns in a narrow container, which only a query sees.
      const narrow = themed.filter(
        rule =>
          rule.media &&
          rule.selector.includes('.wr-stepper--responsive') &&
          rule.selector.endsWith('.wr-stepper__connector')
      );
      expect(narrow.length).toBeGreaterThan(0);
      for (const rule of narrow) {
        expect(declarations(rule.body).get('--wr-stepper-connector-image')).toMatch(/^linear-gradient\((90|270)deg, /);
      }
    });

    it('lie under the open tab as its fill, over a border that stays clear', () => {
      const tabs = themeOf('.wr-tabs');
      expect(tabs.get('--wr-tabs-active-bg')).toBe(`${stripes(5, 1.5, 3)} 0 100% / 100% 9.5px no-repeat`);
      // A border takes no picture, so the bar the component draws is clear.
      expect(tabs.get('--wr-tabs-indicator')).toBe('transparent');
      expect(tabs.get('--wr-tabs-strip-gap')).toBe('1.625rem');
      expect(themeOf('.wr-tabs .wr-tabs__tab .wr-badge').get('--wr-badge-shadow')).toBe('none');
      const upright = themeOf('.wr-tabs.wr-tabs--vertical');
      expect(upright.get('--wr-tabs-active-bg')).toBe(
        `${stripes(5, 1.5, 3, BLUE, OCHRE, '90deg')} 100% 0 / 9.5px 100% no-repeat`
      );
      expect(themeOf('.wr-tabs.wr-tabs--vertical:dir(rtl)').get('--wr-tabs-active-bg')).toBe(
        `${stripes(5, 1.5, 3, BLUE, OCHRE, '270deg')} 0 0 / 9.5px 100% no-repeat`
      );
    });

    it('part breadcrumbs and mark today', () => {
      const crumbs = themeOf('.wr-breadcrumbs');
      expect(crumbs.get('--wr-breadcrumbs-separator-bg')).toBe(stripes(4, 1, 2));
      expect(crumbs.get('--wr-breadcrumbs-separator-width')).toBe('16px');
      expect(crumbs.get('--wr-breadcrumbs-separator-height')).toBe('7px');
      const calendar = themeOf('.wr-calendar');
      expect(calendar.get('--wr-calendar-today-lamp-color')).toBe(stripes(3, 1, 2));
      expect(calendar.get('--wr-calendar-today-lamp-size')).toBe('6px');
      expect(calendar.get('--wr-calendar-today-lamp-width')).toBe('1.125rem');
    });

    it('never fill a hook that is read as a colour', () => {
      // `--wr-calendar-accent` is the colour of an outline, and the bar of a tab is a border.
      for (const hook of ['--wr-calendar-accent', '--wr-tabs-indicator', '--wr-stepper-accent', '--wr-tabs-border']) {
        for (const rule of themed) {
          expect(declarations(rule.body).get(hook) ?? '', `${rule.selector} ${hook}`).not.toContain('gradient');
        }
      }
    });
  });

  describe('a key', () => {
    const button = themeOf('.wr-btn');

    it('stands on an edge of 3px, which a press leaves 1px of', () => {
      expect(button.get('--wr-dreybass-drop')).toBe('3px');
      expect(button.get('--wr-btn-shadow')).toBe('0 var(--wr-dreybass-drop) 0 var(--wr-dreybass-edge)');
      expect(button.get('--wr-btn-active-translate')).toBe('0 2px');
      const pressed = setting('.wr-btn:active', '--wr-dreybass-drop').map(set => set.get('--wr-dreybass-drop'));
      expect(pressed).toContain('1px');
    });

    it('keeps its edge under the keyboard, on a toggle that is on too', () => {
      expect(button.get('--wr-btn-focus-shadow')).toBe('var(--wr-btn-shadow)');
      expect(button.get('--wr-btn-pressed-shadow')).toBe('var(--wr-btn-shadow)');
    });

    it('stays down while it is on or its menu is open', () => {
      const down = themed.filter(rule => declarations(rule.body).get('--wr-btn-translate') === '0 2px');
      expect(down).toHaveLength(1);
      expect(down[0].selector).toContain('.wr-btn--pressed');
      expect(down[0].selector).toContain('[aria-haspopup]:not([aria-haspopup=false])[aria-expanded=true]');
      // In a group the keys stand still.
      expect(down[0].selector).toContain('.wr-btn-group > *');
      expect(themeOf('.wr-btn:is(.wr-btn-group > *)').get('--wr-btn-active-translate')).toBe('none');
      const edge = setting('.wr-btn--pressed', '--wr-dreybass-drop').map(set => set.get('--wr-dreybass-drop'));
      expect(edge).toContain('1px');
    });

    it.each(ROLES)('darkens the edge of a filled %s one by a third of black', role => {
      const edges = setting(`.wr-btn--${role}`, '--wr-dreybass-edge').map(set => set.get('--wr-dreybass-edge'));
      expect(edges).toContain(`color-mix(in srgb, var(--wr-color-${role}), #000 32%)`);
    });

    it('has no edge when it is quiet or off', () => {
      const quiet = themeOf('.wr-btn:is(.wr-btn--ghost, [ghost]:not([ghost=false]), .wr-editor__tool)');
      expect(quiet.get('--wr-btn-shadow')).toBe('none');
      const off = setting('.wr-btn:is(:is([disabled]', '--wr-btn-shadow').map(set => set.get('--wr-btn-shadow'));
      expect(off).toEqual(['none']);
    });

    it('keeps its edge on a filled segment, beside the seam', () => {
      const segment = themeOf('.wr-btn-group > .wr-btn');
      expect(segment.get('--wr-btn-group-raised-shadow')).toBe('var(--wr-btn-shadow)');
      expect(segment.get('--wr-btn-group-segment-shadow')).toBe(
        'var(--wr-btn-shadow), inset -1px 0 0 var(--wr-btn-group-divider)'
      );
      expect(themeOf('.wr-btn-group > .wr-btn:dir(rtl)').get('--wr-btn-group-segment-shadow')).toBe(
        'var(--wr-btn-shadow), inset 1px 0 0 var(--wr-btn-group-divider)'
      );
    });

    it('is the chosen day, the current page and the current row of a sidebar', () => {
      const edge = '0 3px 0 color-mix(in srgb, var(--wr-color-primary), #000 32%)';
      expect(themeOf('.wr-calendar').get('--wr-calendar-selected-shadow')).toBe(edge);
      const page = setting('[aria-current=page]', '--wr-dreybass-edge').map(set => set.get('--wr-dreybass-edge'));
      expect(page).toEqual(['color-mix(in srgb, var(--wr-color-primary), #000 32%)']);
      const row = themeOf('.wr-sidebar__row');
      expect(row.get('--wr-sidebar-row-active-bg')).toBe('var(--wr-dreybass-key)');
      expect(row.get('--wr-sidebar-row-active-color')).toBe('var(--wr-dreybass-on-key)');
      expect(row.get('--wr-sidebar-row-active-shadow')).toBe('0 3px 0 var(--wr-dreybass-key-edge)');
    });

    it('is a cell of a code that holds a figure, and an empty one is a field', () => {
      const cells = themed.filter(
        rule => declarations(rule.body).get('--wr-input-otp-bg') === 'var(--wr-dreybass-key)'
      );
      expect(cells).toHaveLength(1);
      // An empty placeholder never shows, so such a code has fields only.
      expect(cells[0].selector).toContain(':not(:placeholder-shown, [placeholder=""], :focus, :disabled, [readonly])');
      const set = declarations(cells[0].body);
      expect(set.get('--wr-input-otp-color')).toBe('var(--wr-dreybass-on-key)');
      expect(set.get('--wr-input-otp-shadow')).toMatch(/^var\(--wr-dreybass-ring\), 0 3px 0 light-dark\(/);
      expect(themeOf('.wr-input-otp').get('--wr-input-otp-bg')).toBe('var(--wr-dreybass-card)');
    });
  });

  it('leaves a field with no edge', () => {
    for (const block of ['input', 'input-group', 'select', 'cascader']) {
      expect(themeOf(`.wr-${block}`).get(`--wr-${block}-shadow`), block).toBe('var(--wr-dreybass-ring)');
    }
    for (const hook of ['--wr-input-shadow', '--wr-textarea-shadow', '--wr-select-shadow']) {
      for (const rule of themed) {
        expect(declarations(rule.body).get(hook) ?? '', `${rule.selector} ${hook}`).not.toMatch(/\d+px 0 /);
      }
    }
    expect(root.get('--wr-dreybass-ring')).toBe('0 0 0 0 transparent');
  });

  it.each([
    ['button', '.wr-btn', '--wr-btn-translate', ':where(.wr-btn)', 'translate'],
    ['select', '.wr-select', '--wr-select-chip-shadow', '.wr-select__chip', 'box-shadow'],
    ['tree', '.wr-tree', '--wr-tree-chip-shadow', '.wr-tree__chip', 'box-shadow'],
  ])('adds a hook to %s that draws nothing by default', (entry, block, hook, reader, property) => {
    const own = sheet(entry);
    const declared = own.filter(rule => selectors(rule.selector).includes(block));
    expect(declared.map(rule => declarations(rule.body).get(hook)).filter(Boolean)).toEqual(['none']);
    const read = own.filter(rule => selectors(rule.selector).includes(reader));
    expect(read.map(rule => declarations(rule.body).get(property)).filter(Boolean)).toEqual([`var(${hook})`]);
  });

  describe('the panel', () => {
    it('is dark in both schemes, under a sidebar, a segmented, a toast and a tooltip', () => {
      expect(panel.get('--wr-dreybass-page')).toBe(`light-dark(${PANEL[0]}, ${PANEL[1]})`);
      expect(panel.get('--wr-dreybass-ink')).toBe(ON_PANEL);
      expect(themeOf('.wr-sidebar').get('--wr-sidebar-bg')).toBe('var(--wr-dreybass-page)');
      expect(themeOf('.wr-segmented').get('--wr-segmented-bg')).toBe('var(--wr-dreybass-page)');
      expect(themeOf('.wr-toast').get('--wr-toast-bg')).toBe('var(--wr-dreybass-page)');
      expect(themeOf('.wr-tooltip:not(.wr-chart-tooltip)').get('--wr-tooltip-bg')).toBe('var(--wr-dreybass-page)');
    });

    it('takes every role and every text from the dark scheme, whatever the scheme', () => {
      for (const role of ROLES) {
        for (const part of ['', '-contrast', '-dark', '-darker', '-ink', '-soft']) {
          const name = `--wr-color-${role}${part}`;
          expect(panel.get(name), name).toBe(colours(name)[1]);
        }
      }
      expect(panel.get('--wr-dreybass-muted')).toBe(colours('--wr-dreybass-muted')[1]);
    });

    it('keeps its text, its roles, its line and its ring readable on both of its tones', () => {
      const muted = panel.get('--wr-dreybass-muted') ?? '';
      for (const tone of PANEL) {
        expect(contrast(ON_PANEL, tone)).toBeGreaterThanOrEqual(7);
        expect(contrast(muted, tone)).toBeGreaterThanOrEqual(4.5);
        for (const role of ROLES) {
          expect(contrast(panel.get(`--wr-color-${role}-ink`) ?? '', tone), role).toBeGreaterThanOrEqual(4.5);
        }
        expect(contrast(panel.get('--wr-dreybass-line') ?? '', tone)).toBeGreaterThanOrEqual(3);
        expect(contrast(panel.get('--wr-dreybass-focus') ?? '', tone)).toBeGreaterThanOrEqual(3);
      }
      // The ring of the page would not show there.
      expect(contrast(colours('--wr-dreybass-focus')[0], PANEL[0])).toBeLessThan(3);
      expect(panel.get('--wr-focus-ring-color')).toBe(FOCUS);
    });

    it('holds a light key for what is chosen, with a dark word and a dark ring on it', () => {
      const key = colours('--wr-dreybass-key');
      const word = root.get('--wr-dreybass-on-key') ?? '';
      for (const scheme of [0, 1]) expect(contrast(word, key[scheme])).toBeGreaterThanOrEqual(7);
      const segmented = themeOf('.wr-segmented');
      expect(segmented.get('--wr-segmented-selected-bg')).toBe('var(--wr-dreybass-key)');
      expect(segmented.get('--wr-segmented-selected-color')).toBe('var(--wr-dreybass-on-key)');
      const row = setting('.wr-sidebar__row--active', '--wr-focus-ring-color');
      expect(row.map(set => set.get('--wr-focus-ring-color'))).toEqual(['var(--wr-dreybass-on-key)']);
      expect(panel.get('--wr-dreybass-cap')).toBe('var(--wr-dreybass-key)');
      expect(panel.get('--wr-dreybass-on-cap')).toBe('var(--wr-dreybass-on-key)');
    });

    it('lights the arrow beside a current group as the row itself', () => {
      const toggle = themeOf('.wr-sidebar__row--active + .wr-sidebar__toggle');
      expect(toggle.get('--wr-sidebar-chevron')).toBe('var(--wr-dreybass-on-key)');
      expect(toggle.get('--wr-sidebar-toggle-hover-color')).toBe('var(--wr-dreybass-on-key)');
    });

    it('leaves the readout of a chart on the card', () => {
      expect(themeOf('.wr-chart-tooltip').get('--wr-tooltip-bg')).toBe('var(--wr-dreybass-card)');
    });
  });

  it('rings a control with 3px two away, and a field with 3px over its border', () => {
    expect(root.get('--wr-focus-ring-width')).toBe('3px');
    expect(root.get('--wr-focus-ring-offset')).toBe('2px');
    expect(root.get('--wr-focus-ring-color')).toBe(FOCUS);
    expect(root.get('--wr-dreybass-field-edge-focus')).toBe(FOCUS);
    expect(root.get('--wr-dreybass-ring-focus')).toBe(`0 0 0 2px ${FOCUS}`);
    const input = themeOf('.wr-input:focus:not(:disabled)');
    expect(input.get('--wr-input-border')).toBe('var(--wr-dreybass-field-edge-focus)');
    expect(input.get('--wr-input-shadow')).toBe('var(--wr-dreybass-ring-focus)');
  });

  it('keeps the 2px line of a wrong field inside the ring', () => {
    const wrong = setting('.wr-form-field--invalid', '--wr-dreybass-ring-focus').map(set =>
      set.get('--wr-dreybass-ring-focus')
    );
    expect(wrong.length).toBeGreaterThan(0);
    for (const value of wrong) {
      expect(value).toBe(`inset 0 0 0 1px var(--wr-color-danger-ink), 0 0 0 3px ${FOCUS}`);
    }
    const rest = setting('.wr-form-field--invalid', '--wr-dreybass-ring').map(set => set.get('--wr-dreybass-ring'));
    for (const value of rest) expect(value).toBe('inset 0 0 0 1px var(--wr-color-danger-ink)');
  });

  it('outlines a count in the colour of what it lies on, as the ring of a face', () => {
    expect(themeOf('.wr-badge').get('--wr-badge-shadow')).toBe('0 0 0 2px var(--wr-dreybass-ground)');
    expect(themeOf('.wr-avatar-group').get('--wr-avatar-group-ring-color')).toBe('var(--wr-dreybass-ground)');
    expect(themeOf('.wr-timeline-item').get('--wr-timeline-item-dot-halo')).toBe('var(--wr-dreybass-ground)');
    expect(root.get('--wr-dreybass-ground')).toBe(root.get('--wr-dreybass-page'));
    expect(panel.get('--wr-dreybass-ground')).toBe(panel.get('--wr-dreybass-page'));
    const card = themed.filter(
      rule => declarations(rule.body).get('--wr-dreybass-ground') === 'var(--wr-dreybass-card)'
    );
    expect(card).toHaveLength(1);
    for (const surface of ['.wr-card', '.wr-dialog-panel', '.wr-drawer__panel', '.wr-popover-overlay']) {
      expect(card[0].selector).toContain(surface);
    }
  });

  it('rounds the top of a bar, caps its width and parts a pile by 2px', () => {
    expect(root.get('--wr-chart-bar-radius')).toBe('6px');
    expect(themeOf('.wr-bar-chart').get('--wr-bar-chart-bar-max-size')).toBe('4.75rem');
    const piles = setting('.wr-bar-chart', '--wr-bar-chart-bar-shadow').map(
      set => set.get('--wr-bar-chart-bar-shadow') ?? ''
    );
    expect(piles.some(value => value.includes('2px'))).toBe(true);
    expect(themeOf('.wr-line-chart').get('--wr-line-chart-line-width')).toBe('4px');
    expect(themeOf('.wr-donut-chart').get('--wr-donut-chart-slice-gap-width')).toBe('3px');
  });

  it('draws text in the ink and a line in the line, never in a ramp step', () => {
    expect(root.get('--wr-color-on-surface')).toBe(INK);
    expect(root.get('--wr-border-base')).toBe(LINE);
    for (const rule of themed) {
      if (rule.selector === SCOPE || rule.selector === `${SCOPE} ${PANELS}`) continue;
      for (const [property, value] of declarations(rule.body)) {
        expect(value, `${rule.selector} ${property}`).not.toMatch(/var\(--wr-color-gray-\d/);
      }
    }
  });

  it('retunes the inks and the lines for prefers-contrast: more', () => {
    const more = themed.filter(rule => rule.media && rule.selector === SCOPE);
    const inks = new Map<string, string>();
    for (const rule of more) for (const [property, value] of declarations(rule.body)) inks.set(property, value);
    expect(inks.get('--wr-dreybass-muted')).toBe('light-dark(#514a42, #c5bcb0)');
    expect(inks.get('--wr-dreybass-line')).toBe('light-dark(#6e665d, #a0988e)');
    expect(inks.get('--wr-dreybass-hair')).toBe('light-dark(#847f76, #807a72)');
    for (const role of ROLES) {
      const pair = PAIR.exec(inks.get(`--wr-color-${role}-ink`) ?? '');
      expect(pair, role).not.toBeNull();
      for (const ground of [
        '--wr-dreybass-page',
        '--wr-dreybass-card',
        '--wr-dreybass-sunk',
        `--wr-color-${role}-soft`,
      ]) {
        const under = colours(ground);
        expect(contrast(pair?.[1] ?? '', under[0]), `${role} on ${ground} light`).toBeGreaterThanOrEqual(7);
        expect(contrast(pair?.[2] ?? '', under[1]), `${role} on ${ground} dark`).toBeGreaterThanOrEqual(7);
      }
    }
  });
});
