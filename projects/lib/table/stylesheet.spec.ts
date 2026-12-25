import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

/**
 * What the table's stylesheet promises that no rendered DOM in jsdom can show — no
 * layout, no stacking, no cascade from a sheet — held against the COMPILED CSS, the
 * way `charts/stylesheets.spec.ts` does. That each rule then paints what it says is
 * measured in a browser.
 *
 * `sass` is resolved through `@angular/build`, as `theme/sass-entry.spec.ts` does.
 */
const css = compileSass(`@use 'table/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

/** The declarations of every rule whose selector list contains `selector`, joined. */
function declarations(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return [...css.matchAll(new RegExp(`(?:^|\\n)\\s*([^{}]*${escaped}[^{}]*)\\{([^}]*)\\}`, 'g'))]
    .filter(([, list]) => list.split(',').some(part => part.trim() === selector))
    .map(([, , body]) => body)
    .join('\n');
}

describe('the focused tree row over pinned cells', () => {
  // A pinned cell is `position: sticky; z-index: 1` with an opaque background, so it
  // paints over the row's own outline: the ring of a focused tree row stopped at every
  // pinned column.
  it.each(['wr-table__td--pin-left', 'wr-table__td--pin-right'])('draws the block edges of the ring on .%s', cls => {
    const body = declarations(`.wr-table__tr:focus-visible .${cls}::after`);
    expect(body).toMatch(/content: ""/);
    expect(body).toMatch(/position: absolute/);
    expect(body).toMatch(/border-block: var\(--wr-focus-ring-width\) solid var\(--wr-focus-ring-color\)/);
  });

  it('draws an inline edge only where the pinned cell ends the row', () => {
    expect(declarations('.wr-table__tr:focus-visible .wr-table__td--pin-left:first-child::after')).toMatch(
      /border-inline-start: var\(--wr-focus-ring-width\) solid var\(--wr-focus-ring-color\)/
    );
    expect(declarations('.wr-table__tr:focus-visible .wr-table__td--pin-right:last-child::after')).toMatch(
      /border-inline-end: var\(--wr-focus-ring-width\) solid var\(--wr-focus-ring-color\)/
    );
  });

  it('draws none once a responsive table unfreezes its pinned cells into cards', () => {
    expect(declarations('.wr-table--responsive .wr-table__tr:focus-visible .wr-table__td--pin-left::after')).toMatch(
      /content: none/
    );
  });
});

describe('column alignment', () => {
  // `align: 'end'` is the numeric column's alignment, so the modifier carries the
  // tabular digits with it: figures line up down the column without a class of
  // the consumer's own. Logical `end`, so the same rule serves RTL.
  it.each(['wr-table__th--align-end', 'wr-table__td--align-end'])('aligns .%s to the end with tabular digits', cls => {
    const body = declarations(`.${cls}`);
    expect(body).toMatch(/text-align: end/);
    expect(body).toMatch(/font-variant-numeric: tabular-nums/);
  });

  it.each(['wr-table__th--align-center', 'wr-table__td--align-center'])('centres .%s', cls => {
    expect(declarations(`.${cls}`)).toMatch(/text-align: center/);
  });
});

describe('the pinned edge shadow', () => {
  const shadow = /box-shadow: -?0\.375rem 0 0\.375rem -0\.25rem var\(--wr-table-pin-shadow-ink\)/;

  // A shadow beside a pinned column says columns are hidden behind it, so a table
  // that fits draws none: the bare edge class carries the fade only.
  it.each([
    'wr-table__th--pin-edge-left',
    'wr-table__td--pin-edge-left',
    'wr-table__th--pin-edge-right',
    'wr-table__td--pin-edge-right',
  ])('is not on the bare .%s', cls => {
    const body = declarations(`.${cls}`);
    expect(body).not.toMatch(/box-shadow:/);
    expect(body).toMatch(/transition: box-shadow var\(--wr-transition-base\)/);
  });

  it.each([
    ['start', 'left'],
    ['end', 'right'],
  ])('waits for the host to overflow at the %s', (side, pin) => {
    for (const cell of ['th', 'td']) {
      expect(declarations(`.wr-table--overflow-${side} .wr-table__${cell}--pin-edge-${pin}`)).toMatch(shadow);
    }
  });

  it('leans the other way under RTL, at the same specificity', () => {
    const ltr = declarations('.wr-table--overflow-start .wr-table__td--pin-edge-left');
    const rtl = declarations(':where([dir=rtl]) .wr-table--overflow-start .wr-table__td--pin-edge-left');
    expect(ltr).toMatch(/box-shadow: 0\.375rem/);
    expect(rtl).toMatch(/box-shadow: -0\.375rem/);
    expect(declarations(':where([dir=rtl]) .wr-table--overflow-end .wr-table__td--pin-edge-right')).toMatch(
      /box-shadow: 0\.375rem/
    );
  });

  it('never crosses the two sides', () => {
    expect(css).not.toMatch(/overflow-start [^{,]*pin-edge-right/);
    expect(css).not.toMatch(/overflow-end [^{,]*pin-edge-left/);
  });
});

describe('the cells of an editable table', () => {
  it('rings a focused data cell inside its own box', () => {
    const body = declarations('.wr-table__td:focus-visible');
    expect(body).toMatch(/outline: var\(--wr-focus-ring-width\)/);
    expect(body).toMatch(/outline-offset: -2px/);
  });

  it('pads the editing cell through its hook and lets the editor past a truncated cell', () => {
    const body = declarations('.wr-table__table .wr-table__td--editing');
    expect(body).toMatch(/padding: var\(--wr-table-edit-padding\)/);
    expect(body).toMatch(/overflow: visible/);
  });
});

describe('cell padding', () => {
  const padding =
    /padding: calc\(var\(--wr-table-cell-padding-y\) \* var\(--wr-density-y, 1\)\)\s+calc\(var\(--wr-table-cell-padding-x\) \* var\(--wr-density-x, 1\)\)/;

  it('defaults the hooks to the spacing scale', () => {
    const base = declarations('.wr-table');
    expect(base).toMatch(/--wr-table-cell-padding-y: var\(--wr-space-md\);/);
    expect(base).toMatch(/--wr-table-cell-padding-x: var\(--wr-space-lg\);/);
  });

  it.each(['wr-table__th', 'wr-table__td', 'wr-table__foot-cell'])(
    'pads .%s through the hooks, times the density',
    cls => {
      expect(declarations(`.${cls}`)).toMatch(padding);
    }
  );

  it('lines a group band up with the cells', () => {
    expect(declarations('.wr-table')).toMatch(/--wr-table-group-inner-padding-y: var\(--wr-space-sm\);/);
    expect(declarations('.wr-table__group-inner')).toMatch(
      /padding: calc\(var\(--wr-table-group-inner-padding-y\) \* var\(--wr-density-y, 1\)\)\s+calc\(var\(--wr-table-cell-padding-x\) \* var\(--wr-density-x, 1\)\)/
    );
  });

  // The preview has left `.wr-table`, so each hook carries its default with it.
  it('keeps the default padding on a dragged header, outside the table', () => {
    expect(declarations('.cdk-drag-preview.wr-table__th')).toMatch(
      /padding: calc\(var\(--wr-table-cell-padding-y, var\(--wr-space-md\)\) \* var\(--wr-density-y, 1\)\)\s+calc\(var\(--wr-table-cell-padding-x, var\(--wr-space-lg\)\) \* var\(--wr-density-x, 1\)\)/
    );
  });

  it.each(['.wr-table--sm', '.wr-table:where([size=sm])'])('tightens the hooks on %s, on the spacing scale', sm => {
    const body = declarations(sm);
    expect(body).toMatch(/--wr-table-cell-padding-y: var\(--wr-space-xs\);/);
    expect(body).toMatch(/--wr-table-cell-padding-x: var\(--wr-space-sm\);/);
    expect(body).toMatch(/--wr-table-group-inner-padding-y: var\(--wr-space-xs\);/);
  });

  // Same specificity as the base block, so source order is what lets `sm` win.
  it('declares the sm values after the defaults', () => {
    expect(css.lastIndexOf('--wr-table-cell-padding-y: var(--wr-space-xs)')).toBeGreaterThan(
      css.lastIndexOf('--wr-table-group-inner-padding-y: var(--wr-space-sm)')
    );
  });

  it('never multiplies a literal by the density again', () => {
    expect(css).not.toMatch(/calc\([\d.]+rem \* var\(--wr-density-/);
  });
});

describe('the table frame', () => {
  it('draws the outer frame from its own hooks', () => {
    const body = declarations('.wr-table');
    expect(body).toMatch(/--wr-table-frame-width: 1px/);
    expect(body).toMatch(/--wr-table-frame-color: var\(--wr-table-border\)/);
    expect(body).toMatch(/border: var\(--wr-table-frame-width\) solid var\(--wr-table-frame-color\)/);
  });
});

describe('a quiet button on a chosen row', () => {
  // The tint of the button lies over the tint of the row, and the ink of a role is
  // calibrated for one of them: a pressed primary read 4.34:1.
  it.each(['primary', 'success', 'warning', 'danger', 'info'])('leans a %s label to the text of the row', name => {
    expect(css).toMatch(
      new RegExp(
        `\\.wr-table__tr--selected \\.wr-btn--ghost\\.wr-btn--${name}:is\\(:hover, :active\\) \\{\\s*` +
          `--wr-btn-color: color-mix\\(in srgb, var\\(--wr-color-${name}-ink\\) 80%, currentcolor\\)`
      )
    );
  });
});

describe('the search field of a column filter', () => {
  it('draws focus as every field does', () => {
    const focus = declarations('.wr-table-filter__search:focus');
    expect(focus).toMatch(/border-color: var\(--wr-color-primary\)/);
    expect(focus).toMatch(/box-shadow: var\(--wr-table-filter-search-focus-shadow\)/);
    expect(focus).toMatch(/outline: none/);
    expect(css).toMatch(
      /--wr-table-filter-search-focus-shadow: 0 0 0 var\(--wr-focus-field-halo-width\) var\(--wr-focus-field-halo\)/
    );
  });
});

describe('row tones', () => {
  const TONES = ['danger', 'warning', 'success', 'info'];
  const PINS = ['wr-table__td--pin-left', 'wr-table__td--pin-right'];
  const layer = (hook: string): string => `linear-gradient(var(${hook}), var(${hook}))`;

  it.each(TONES)('defaults the %s hook to the soft role', tone => {
    expect(declarations('.wr-table')).toContain(`--wr-table-row-${tone}: var(--wr-color-${tone}-soft);`);
  });

  // A layer rather than the row's colour: the hover fill and the selection tint
  // are the colour, and stay under it.
  it.each(TONES)('lays the %s tint over the row and over its pinned cells', tone => {
    const tint = `background-image: ${layer(`--wr-table-row-${tone}`)}`;
    const row = declarations(`.wr-table__tr.wr-table__tr--${tone}`);
    expect(row).toContain(tint);
    expect(row).not.toMatch(/background(-color)?:/);
    for (const pin of PINS) expect(declarations(`.wr-table__tr--${tone} > .${pin}`)).toContain(tint);
  });

  // A pinned cell is opaque, so it repeats the state under the tint itself.
  it.each(TONES)('keeps the selection and the hover under the %s tint on a pinned cell', tone => {
    const tint = layer(`--wr-table-row-${tone}`);
    for (const pin of PINS) {
      expect(declarations(`.wr-table__tr--${tone}.wr-table__tr--selected > .${pin}`)).toContain(
        `background-image: ${tint}, ${layer('--wr-table-row-selected')}`
      );
      for (const state of ['link', 'clickable']) {
        expect(declarations(`.wr-table__tr--${tone}.wr-table__tr--${state}:hover > .${pin}`)).toContain(
          `background-image: ${tint}, ${layer('--wr-table-row-hover')}`
        );
      }
    }
  });

  it.each(TONES)('draws the %s tint once when the row is a card', tone => {
    for (const pin of PINS) {
      expect(declarations(`.wr-table--responsive .wr-table__tr.wr-table__tr--${tone} > .${pin}`)).toContain(
        'background-image: none'
      );
    }
  });
});
