/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declarations, declared, selectors, THEMES, themeSheet } from './spec-theme';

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

describe('the caption buttons of a window', () => {
  it.each(['rodkovsky', 'tanakoike'])('%s draws them in the ink of the bar', theme => {
    const button = setOn(theme, /:not\(\.wr-window--os-macos\) \.wr-window__chrome-action$/);
    expect(button.get('--wr-window-chrome-action-color')).toBe('var(--wr-window-chrome-color)');
    expect(button.get('--wr-window-chrome-action-active-color')).toBe('var(--wr-window-chrome-color)');
    expect(button.get('--wr-window-chrome-action-hover-bg')).toContain('var(--wr-window-chrome-color)');
  });
});

describe('the current dot of a carousel', () => {
  it('howlivan draws it light in a dark rim, on any slide', () => {
    expect(themeSheet('howlivan').of('.wr-carousel').get('--wr-carousel-dot-active-bg')).toBe('#ffffff');
    const dot = setOn('howlivan', /\.wr-carousel__dot--active$/);
    expect(dot.get('--wr-carousel-dot-edge')).toBe('var(--wr-howlivan-k)');
  });
});

describe('the mask of the image cropper', () => {
  it.each(THEMES)('%s dims what is cut off by half', theme => {
    const mask = themeSheet(theme).of('.wr-image-cropper').get('--wr-image-cropper-backdrop-bg');
    expect(mask).toBe('rgb(0 0 0 / 50%)');
  });
});

describe('strong text', () => {
  it.each(['tufte', 'yamaeda', 'imhof'])('%s keeps it bold in the editor and in prose', theme => {
    const { of } = themeSheet(theme);
    expect(of('.wr-editor').get('--wr-editor-content-strong-font-weight')).toBe('700');
    expect(of('.wr-typeset strong').get('--wr-font-weight-semibold')).toBe('700');
  });
});

describe('a tool that is on and the chosen view of an event calendar', () => {
  it.each(['brockinger', 'beckston', 'yamaeda', 'imhof'])('%s fills the tool as its chosen segment', theme => {
    const { of } = themeSheet(theme);
    const editor = of('.wr-editor');
    const segmented = of('.wr-segmented');
    expect(segmented.get('--wr-segmented-selected-bg')).toBeDefined();
    expect(segmented.get('--wr-segmented-selected-color')).toBeDefined();
    expect(editor.get('--wr-editor-tool-active-bg')).toBe(segmented.get('--wr-segmented-selected-bg'));
    expect(editor.get('--wr-editor-tool-active-color')).toBe(segmented.get('--wr-segmented-selected-color'));
  });

  it.each(['beckston', 'yamaeda', 'imhof'])('%s fills the view the same way', theme => {
    const view = setOn(theme, /\.wr-event-calendar__view\.wr-btn\[aria-pressed=true\]:not\(.*\)$/);
    const fill = themeSheet(theme).of('.wr-segmented').get('--wr-segmented-selected-bg');
    expect(fill).toBeDefined();
    expect(view.get('--wr-btn-bg')).toBe(fill);
  });

  it.each(['ramsive', 'ratzlaff', 'howlivan', 'tanakoike'])('%s draws the tool and the view by one rule', theme => {
    const rule = themeSheet(theme).themed.find(
      found =>
        found.selector.includes('.wr-editor__tool--active') &&
        found.selector.includes('.wr-event-calendar__view') &&
        found.selector.includes('aria-pressed=true')
    );
    expect(rule).toBeDefined();
  });

  it('howlivan leaves the tool that is on out of the flat tools', () => {
    const flat = themeSheet('howlivan').themed.find(rule => rule.selector.includes('.wr-btn.wr-editor__tool:not('));
    expect(flat?.selector).toContain('.wr-editor__tool--active');
  });

  it('tufte rules both in red', () => {
    const tool = setOn('tufte', /\.wr-editor__tool--active:not\(.*\)$/);
    const view = setOn('tufte', /\.wr-event-calendar__view\.wr-btn\[aria-pressed=true\]:not\(.*\)$/);
    expect(tool.get('--wr-btn-bg')).toContain('var(--wr-color-danger)');
    expect(view.get('--wr-btn-bg')).toContain('var(--wr-color-danger)');
  });
});

describe('the active row of a command palette', () => {
  it.each(['rodkovsky', 'ratzlaff', 'danneburn', 'wisskho', 'chaudring'])(
    '%s draws no bar before a solid one',
    theme => {
      const row = setOn(theme, /\.wr-command-palette__option--active$/);
      expect(row.get('--wr-color-primary')).toBe('transparent');
    }
  );

  it.each(['tanakoike', 'yamaeda', 'dreybass'])('%s squares its start, so the bar stands straight', theme => {
    const row = setOn(theme, /\.wr-command-palette__option\.wr-command-palette__option--active$/);
    expect(row.get('--wr-command-palette-option-radius')).toMatch(/^0 .* 0$/);
    const mirrored = setOn(theme, /\.wr-command-palette__option--active:dir\(rtl\)$/);
    expect(mirrored.get('--wr-command-palette-option-radius')).toContain(' 0 0 ');
  });

  it('danneburn frames the panel and fills the row in ink', () => {
    const { of } = themeSheet('danneburn');
    expect(of('.wr-command-palette__panel').get('--wr-command-palette-panel-border')).toBe('var(--wr-danneburn-ink)');
    expect(of('.wr-command-palette__panel').get('--wr-command-palette-panel-shadow')).toBe('var(--wr-danneburn-frame)');
    const row = of('.wr-command-palette__option--active');
    expect(row.get('--wr-command-palette-option-active-bg')).toBe('var(--wr-danneburn-ink)');
  });
});

describe('a button that floats', () => {
  const dressed = [
    'danneburn',
    'tanakoike',
    'beckston',
    'ratzlaff',
    'tufte',
    'yamaeda',
    'imhof',
    'oxendrup',
    'dreybass',
    'wisskho',
    'chaudring',
    'herkins',
  ];

  it.each(dressed)('%s draws the speed dial, the arrows and the handles as its buttons', theme => {
    const { of } = themeSheet(theme);
    for (const [selector, hook] of [
      ['.wr-speed-dial', '--wr-speed-dial-action-shadow'],
      ['.wr-back-top', '--wr-back-top-shadow'],
      ['.wr-carousel', '--wr-carousel-nav-shadow'],
      ['.wr-compare', '--wr-compare-handle-shadow'],
      ['.wr-image-cropper', '--wr-image-cropper-handle-border'],
    ]) {
      expect(of(selector).get(hook)).toBeDefined();
    }
  });

  it.each(['danneburn', 'tanakoike', 'beckston'])('%s inks the border of a dial action, so one ring shows', theme => {
    const dial = themeSheet(theme).of('.wr-speed-dial');
    expect(dial.get('--wr-speed-dial-action-border')).toMatch(/var\(--wr-[a-z]+-(ink|line)\)/);
  });

  it('howlivan raises the dial, the handles and squares the send button', () => {
    const { of } = themeSheet('howlivan');
    expect(of('.wr-speed-dial__action').get('--wr-speed-dial-action-shadow')).toContain('var(--wr-howlivan-hi)');
    expect(of('.wr-compare').get('--wr-compare-handle-shadow')).toContain('var(--wr-howlivan-hi)');
    expect(of('.wr-image-cropper').get('--wr-image-cropper-handle-bg')).toContain('var(--wr-howlivan-hi)');
    expect(of('.wr-btn.wr-comment-composer__send').get('--wr-btn-radius')).toBe('0px');
    const off = setOn('howlivan', /\.wr-btn\.wr-transfer__move:is\(.*\)$/);
    expect(off.get('--wr-btn-color')).toMatch(/^color-mix/);
  });

  it('ratzlaff draws the moves of a transfer in plastic', () => {
    // Without the outline in it the selector loses to the rule of an outlined intent.
    const move = setOn('ratzlaff', /\.wr-btn\.wr-transfer__move:is\(\.wr-btn--outlined, .*\):not\(.*\)$/);
    expect(move.get('--wr-btn-bg')).toBe('var(--wr-ratzlaff-plastic)');
  });
});

describe('the marks of a chart', () => {
  it.each(['howlivan', 'imhof'])('%s squares them on the scope, not on the bar chart alone', theme => {
    expect(themeSheet(theme).root.get('--wr-chart-bar-radius')).toBe('0px');
  });

  it('yamaeda cuts a small leaf out of a cell and of a meter', () => {
    const { of } = themeSheet('yamaeda');
    expect(of('.wr-heatmap-chart').get('--wr-heatmap-chart-cell-radius')).toBe('7px 2px 7px 2px');
    expect(of('.wr-calendar-heatmap').get('--wr-calendar-heatmap-cell-radius')).toBe('7px 2px 7px 2px');
    expect(of('.wr-meter-group').get('--wr-meter-group-bar-radius')).toBe('7px 2px 7px 2px');
  });
});

describe('a line of howlivan in the dark', () => {
  const etch = 'light-dark(var(--wr-howlivan-lo), var(--wr-howlivan-hi))';

  it.each([
    ['.wr-divider', '--wr-border-base'],
    ['.wr-collapse', '--wr-collapse-border'],
    ['.wr-page-header', '--wr-page-header-border'],
    ['.wr-anchor', '--wr-anchor-border'],
  ])('%s takes the light of the groove', (selector, hook) => {
    expect(themeSheet('howlivan').of(selector).get(hook)).toBe(etch);
  });

  it('etches the line of a timeline with both halves', () => {
    const connector = themeSheet('howlivan').of('.wr-timeline-item').get('--wr-timeline-item-connector');
    expect(connector).toContain('var(--wr-howlivan-hi)');
    expect(connector).toContain('var(--wr-howlivan-lo)');
  });
});

describe('the ring of a stacked avatar and the halo of a marker', () => {
  it.each([
    ['ratzlaff', 'page', 'card'],
    ['tanakoike', 'page', 'paper'],
    ['yamaeda', 'page', 'card'],
    ['imhof', 'page', 'card'],
    ['howlivan', 'page', 'card'],
    ['rodkovsky', 'paper', 'sheet'],
  ])('%s takes the %s for a halo, and the %s on a card', (theme, page, card) => {
    const { of } = themeSheet(theme);
    const halo = '--wr-timeline-item-dot-halo';
    expect(of('.wr-timeline-item').get(halo)).toBe(`var(--wr-${theme}-${page})`);
    expect(setOn(theme, /:is\(\.wr-card, [^)]*\) \.wr-timeline-item$/).get(halo)).toBe(`var(--wr-${theme}-${card})`);
  });

  it.each([
    ['beckston', 'card'],
    ['ratzlaff', 'card'],
    ['tanakoike', 'paper'],
    ['yamaeda', 'card'],
    ['imhof', 'card'],
  ])('%s rings a face on a card in the %s', (theme, card) => {
    const ring = setOn(theme, /:is\(\.wr-card, [^)]*\) \.wr-avatar-group$/).get('--wr-avatar-group-ring-color');
    expect(ring).toBe(`var(--wr-${theme}-${card})`);
  });

  /** The containers a theme takes for cards, as its rule lists them. */
  const surfaces = (theme: string, end: string): string[] => {
    const rule = themeSheet(theme).themed.find(
      found => found.selector.includes(':is(.wr-card, ') && found.selector.endsWith(end)
    );
    return /:is\(([^)]*)\)/.exec(rule?.selector ?? '')?.[1].split(', ') ?? [];
  };

  it.each(['beckston', 'tanakoike'])('%s rings a face in a table, a dialog and a drawer too', theme => {
    expect(surfaces(theme, '.wr-avatar-group')).toEqual(
      expect.arrayContaining(['.wr-table', '.wr-dialog-panel', '.wr-drawer__panel', '.wr-popover-overlay'])
    );
  });

  it.each(['yamaeda', 'imhof'])('%s leaves a bare table to the page', theme => {
    const list = surfaces(theme, '.wr-avatar-group');
    expect(list).toEqual(expect.arrayContaining(['.wr-dialog-panel', '.wr-drawer__panel']));
    expect(list).not.toContain('.wr-table');
  });

  it('ratzlaff takes the well for a table and keeps the page on a striped dialog', () => {
    expect(surfaces('ratzlaff', '.wr-avatar-group')).not.toContain('.wr-dialog-panel');
    const { of } = themeSheet('ratzlaff');
    expect(of('.wr-table .wr-avatar-group').get('--wr-avatar-group-ring-color')).toBe('var(--wr-ratzlaff-well)');
    expect(of('.wr-table .wr-timeline-item').get('--wr-timeline-item-dot-halo')).toBe('var(--wr-ratzlaff-well)');
  });

  it('howlivan takes a table for paper, and a dialog for the page', () => {
    const list = surfaces('howlivan', '.wr-timeline-item');
    expect(list).toContain('.wr-table');
    expect(list).not.toContain('.wr-dialog-panel');
  });
});

describe('a bottom nav', () => {
  it.each([
    ['tufte', '0px'],
    ['beckston', 'var(--wr-border-radius-sm)'],
  ])('%s squares the place of the current icon', (theme, radius) => {
    const nav = themeSheet(theme).of(':is(.wr-bottom-nav, .wr-bottom-nav__sheet)');
    expect(nav.get('--wr-bottom-nav-pill-radius')).toBe(radius);
  });

  it.each(['tufte', 'yamaeda', 'imhof'])('%s hangs the count clear of the top line', theme => {
    const badge = themeSheet(theme).of('.wr-bottom-nav__icon > .wr-badge');
    expect(badge.get('--wr-badge-anchor-offset-y')).toBe('0.5625rem');
  });
});

describe('a month between the arrows and the parts of a colour picker', () => {
  it('tanakoike keeps the title of a calendar small enough for one line', () => {
    const calendar = themeSheet('tanakoike').of('.wr-calendar');
    expect(calendar.get('--wr-calendar-label-font-size')).toBe('1.125rem');
    expect(calendar.get('--wr-calendar-label-padding-x')).toBe('0.25rem');
  });

  it('danneburn rounds the hex field as its other fields', () => {
    const field = themeSheet('danneburn').of('.wr-color-picker__field');
    expect(field.get('--wr-color-picker-field-radius')).toBe('var(--wr-border-radius-pill)');
  });

  it.each(['tufte', 'beckston', 'imhof'])('%s squares the colour bars', theme => {
    expect(themeSheet(theme).of('.wr-color-picker').get('--wr-color-picker-slider-radius')).toBe('0px');
  });
});

describe('the lines and labels of a chart', () => {
  it('ratzlaff cuts the ends of a line square, so its dashes stay apart', () => {
    expect(themeSheet('ratzlaff').of('.wr-line-chart').get('--wr-line-chart-line-cap')).toBe('butt');
  });

  it.each([
    ['beckston', '0px'],
    ['tufte', '0px'],
    ['howlivan', '0px'],
    ['imhof', '4px'],
  ])('%s does not print the share of a funnel on a pill', (theme, radius) => {
    expect(themeSheet(theme).of('.wr-funnel-chart').get('--wr-funnel-chart-gap-label-radius')).toBe(radius);
  });
});

describe('the frames and hints of rodkovsky', () => {
  it.each([
    ['.wr-event-calendar', '--wr-event-calendar-line'],
    ['.wr-layout-header', '--wr-layout-header-border'],
    ['.wr-layout-footer', '--wr-layout-footer-border'],
    ['.wr-layout-sider', '--wr-layout-sider-border'],
    ['.wr-graph', '--wr-graph-card-border'],
    ['.wr-graph', '--wr-graph-control-border'],
    ['.wr-bottom-nav', '--wr-bottom-nav-border'],
  ])('%s takes the ink for %s', (selector, hook) => {
    expect(themeSheet('rodkovsky').of(selector).get(hook)).toBe('var(--wr-rodkovsky-ink)');
  });

  it('prints the hint of a step lighter than its label', () => {
    const hint = themeSheet('rodkovsky').of(':is(.wr-stepper__description, .wr-stepper__optional)');
    expect(hint.get('--wr-stepper-hint-font-weight')).toBe('400');
    expect(hint.get('--wr-stepper-muted')).toBe('var(--wr-rodkovsky-muted)');
  });
});

describe('the edges of howlivan on white', () => {
  it('keeps a line under tabs in light', () => {
    expect(themeSheet('howlivan').of('.wr-tabs').get('--wr-tabs-border')).toBe(
      'light-dark(var(--wr-howlivan-lo), var(--wr-howlivan-hi))'
    );
  });

  const pale =
    'light-dark(color-mix(in srgb, var(--wr-howlivan-lo) 55%, var(--wr-howlivan-hi)), var(--wr-howlivan-hi))';

  it.each([
    ['.wr-tag', '--wr-tag-shadow'],
    ['.wr-tag:is(.wr-tag--outlined, [outlined]:not([outlined=false]))', '--wr-tag-shadow'],
    ['.wr-progress', '--wr-progress-track-shadow'],
    ['.wr-radio', '--wr-radio-shadow'],
  ])('draws all four sides of %s wherever it stands', (selector, hook) => {
    expect(themeSheet('howlivan').of(selector).get(hook)).toContain(pale);
  });
});

describe('a timeline', () => {
  it('rings a station of beckston in the colour of its line', () => {
    const item = themeSheet('beckston').of('.wr-timeline-item');
    expect(item.get('--wr-timeline-item-connector')).toBeDefined();
    expect(item.get('--wr-timeline-item-dot-halo')).toBe(item.get('--wr-timeline-item-connector'));
  });

  it.each(['beckston', 'tufte'])('%s sets the date level with its dot', theme => {
    const time = themeSheet(theme).of('.wr-timeline-item__time');
    expect(time.get('--wr-timeline-item-time-line-height')).toBe('1rem');
  });
});

describe('a floating button of kare', () => {
  it.each([
    ['.wr-speed-dial', '--wr-speed-dial-shadow'],
    ['.wr-speed-dial', '--wr-speed-dial-action-shadow'],
    ['.wr-back-top', '--wr-back-top-shadow'],
  ])('%s parts its shadow from the button in dark', (selector, hook) => {
    const shadow = themeSheet('kare').of(selector).get(hook);
    expect(shadow).toContain('0 0 0 2px light-dark(transparent, var(--wr-kare-page))');
  });
});

describe('a code of rodkovsky', () => {
  it('lowers its figures into the middle of the cell', () => {
    const otp = themeSheet('rodkovsky').of('.wr-input-otp');
    expect(otp.get('--wr-input-otp-cell-padding-top')).toBe('calc(0.28em * var(--wr-rodkovsky-lift))');
    const cell = declared('input-otp', '.wr-input-otp__cell');
    expect(cell.get('padding')).toBe('var(--wr-input-otp-cell-padding-top) 0 0');
    expect(declared('input-otp', '.wr-input-otp').get('--wr-input-otp-cell-padding-top')).toBe('0px');
  });

  it('frames a disabled cell as other disabled fields', () => {
    const cell = themeSheet('rodkovsky').of('.wr-input-otp .wr-input-otp__cell:disabled');
    expect(cell.get('--wr-input-otp-border')).toBe('var(--wr-rodkovsky-edge-off)');
    expect(cell.get('--wr-input-otp-shadow')).toBe('inset 0 0 0 2px var(--wr-rodkovsky-edge-off)');
  });
});

describe('the open branch of a danneburn cascader', () => {
  it('is a capsule of ink, as the chosen row of a select', () => {
    const { of } = themeSheet('danneburn');
    const panel = of('.wr-cascader-panel');
    const select = of('.wr-select-panel');
    expect(panel.get('--wr-cascader-opt-active-bg')).toBe(select.get('--wr-option-selected-bg'));
    expect(panel.get('--wr-cascader-opt-active-color')).toBe(select.get('--wr-option-selected-color'));
    const row = of('.wr-cascader-panel .wr-cascader__opt--active');
    expect(row.get('--wr-cascader-opt-arrow-color')).toBe(select.get('--wr-option-selected-color'));
  });
});

describe('the end of a knob', () => {
  it.each(['brockinger', 'rodkovsky', 'kare'])('%s leaves the arc its square end', theme => {
    expect(themeSheet(theme).of('.wr-knob__surface').get('--wr-knob-handle-radius')).toBe('0px');
  });
});

describe('the chosen segment of rodkovsky', () => {
  it('lets the rim of the thumb show on its start side', () => {
    const chosen = themeSheet('rodkovsky').of('.wr-segmented__option--selected');
    expect(chosen.get('--wr-segmented-divider')).toBe('3px solid transparent');
    expect(declared('segmented', '.wr-segmented__option + .wr-segmented__option').get('border-inline-start')).toBe(
      'var(--wr-segmented-divider)'
    );
  });
});

describe('the small buttons of a howlivan speed dial', () => {
  it('keep their fill inside the border, so no line shows round the bevel', () => {
    const action = themeSheet('howlivan').of('.wr-speed-dial__action');
    expect(action.get('--wr-speed-dial-action-bg')).toBe('var(--wr-howlivan-page) padding-box');
    expect(action.get('--wr-speed-dial-action-hover-bg')).toBe('var(--wr-howlivan-hi2) padding-box');
    expect(action.get('--wr-speed-dial-action-border')).toBe('transparent');
  });
});

describe('the line of a beckston timeline', () => {
  const item = '.wr-timeline--vertical .wr-timeline-item';

  it('runs from station to station, behind both', () => {
    const { of } = themeSheet('beckston');
    expect(of(item).get('--wr-timeline-item-connector-start')).toBe('0.5rem');
    expect(of(item).get('--wr-timeline-item-connector-end')).toBe('calc(-1 * var(--wr-timeline-gap) - 0.5rem)');
  });

  it('stops at the ring of a hollow one', () => {
    const { of } = themeSheet('beckston');
    expect(of(`${item}.wr-timeline-item--neutral`).get('--wr-timeline-item-connector-start')).toBe('1rem');
    expect(of(`${item}:has(+ .wr-timeline-item--neutral)`).get('--wr-timeline-item-connector-end')).toBe(
      'calc(-1 * var(--wr-timeline-gap) - 0.125rem)'
    );
  });

  it('leaves the default line where it was', () => {
    const own = declared('timeline', '.wr-timeline-item');
    expect(own.get('--wr-timeline-item-connector-start')).toBe('1rem');
    expect(own.get('--wr-timeline-item-connector-end')).toBe('-1.25rem');
    const line = declared('timeline', '.wr-timeline--vertical .wr-timeline-item::before');
    expect(line.get('top')).toBe('var(--wr-timeline-item-connector-start)');
    expect(line.get('bottom')).toBe('var(--wr-timeline-item-connector-end)');
  });
});

describe('a read-only select of danneburn under the keyboard', () => {
  it('draws the line of a read-only field, and a wrong one keeps its red', () => {
    const { themed, of } = themeSheet('danneburn');
    const own = '.wr-select.wr-select--readonly .wr-select__trigger';
    expect(of(own).get('--wr-focus-ring-shadow')).toBe('var(--wr-select-focus-shadow)');
    // The two selectors weigh the same, so the wrong one has to come later.
    const at = (end: string): number => themed.findIndex(rule => !rule.media && rule.selector.endsWith(end));
    expect(at(':is(.wr-select__trigger, .wr-cascader__trigger, .wr-tree__trigger)')).toBeGreaterThan(at(own));
  });
});

describe('the arrows of a carousel and the handle of a compare', () => {
  it.each([
    ['brockinger', 'paper', '2px'],
    ['rodkovsky', 'sheet', '3px'],
    ['kare', 'page', '1px'],
  ])('%s are solid %s in a %s frame', (theme, ground, width) => {
    const { of } = themeSheet(theme);
    const fill = `var(--wr-${theme}-${ground})`;
    const frame = `inset 0 0 0 ${width} var(--wr-${theme}-ink)`;
    const carousel = of('.wr-carousel');
    for (const part of ['nav', 'toggle']) {
      expect(carousel.get(`--wr-carousel-${part}-bg`)).toBe(fill);
      expect(carousel.get(`--wr-carousel-${part}-shadow`)).toBe(frame);
      expect(carousel.get(`--wr-carousel-${part}-hover-bg`)).toBe(`var(--wr-${theme}-ink)`);
    }
    expect(of('.wr-compare').get('--wr-compare-handle-bg')).toBe(fill);
    expect(of('.wr-compare').get('--wr-compare-handle-shadow')).toBe(frame);
    // The plate turns ink, and the frame turns with it: on an ink slide it is all that shows.
    const turned = `inset 0 0 0 ${width} ${fill}`;
    const toggle = of('.wr-carousel__toggle:hover');
    expect(toggle.get('--wr-carousel-toggle-color')).toBe(fill);
    expect(toggle.get('--wr-carousel-toggle-shadow')).toBe(turned);
    const nav = setOn(theme, /\.wr-carousel__nav:hover:not\(.*\)$/);
    expect(nav.get('--wr-carousel-nav-shadow')).toBe(turned);
  });
});

describe('today in a calendar with content in its days', () => {
  it('puts the lamp between the number and the content', () => {
    const lamp = declared('calendar', '.wr-calendar__day--custom.wr-calendar__day--today::after');
    expect(lamp.get('position')).toBe('static');
    expect(declared('calendar', '.wr-calendar__day-content').get('order')).toBe('1');
  });
});
