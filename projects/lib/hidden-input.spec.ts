import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

import { Component, type Type } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrCheckbox } from 'ngwr/checkbox';
import { WrRadio, WrRadioGroup } from 'ngwr/radio';
import { WrSwitch } from 'ngwr/switch';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';

import { compileSass, LIB } from './spec-sass';
import { declarations, selectors, sheet } from './themes/spec-theme';

/**
 * A control that hides its native input with `position: absolute` must be the
 * input's containing block. Otherwise the input is placed against the nearest
 * positioned ancestor, which can sit outside a scroller between them (a
 * `wr-table` host around its scrolling body): the input then overflows that
 * ancestor, and focusing it makes the browser scroll the ancestor, which moves
 * everything inside it out of view.
 */
@Component({
  imports: [WrCheckbox],
  template: `<div class="outer">
    <div class="scroller"><wr-checkbox>Row</wr-checkbox></div>
  </div>`,
})
class CheckboxHost {}

@Component({
  imports: [WrRadio, WrRadioGroup],
  template: `<div class="outer">
    <div class="scroller">
      <wr-radio-group><wr-radio value="a">Row</wr-radio></wr-radio-group>
    </div>
  </div>`,
})
class RadioHost {}

@Component({
  imports: [WrSwitch],
  template: `<div class="outer">
    <div class="scroller"><wr-switch>Row</wr-switch></div>
  </div>`,
})
class SwitchHost {}

const CASES: readonly { name: string; host: Type<unknown>; block: string }[] = [
  { name: 'checkbox', host: CheckboxHost, block: 'wr-checkbox' },
  { name: 'radio', host: RadioHost, block: 'wr-radio' },
  { name: 'switch', host: SwitchHost, block: 'wr-switch' },
];

describe('a visually hidden native input', () => {
  let style: HTMLStyleElement | null = null;

  afterEach(() => {
    style?.remove();
    style = null;
  });

  for (const { name, host, block } of CASES) {
    it(`has its ${name} as its containing block, not a positioned ancestor outside the scroller`, () => {
      style = document.createElement('style');
      style.textContent = `${compileSass(`@use '${name}/styles';`)}
        .outer { position: relative; overflow: hidden; height: 40px; }
        .scroller { overflow: auto; height: 40px; }`;
      document.head.append(style);

      const fixture = TestBed.createComponent(host);
      fixture.detectChanges();
      const root = fixture.nativeElement as HTMLElement;
      const input = root.querySelector<HTMLInputElement>(`.${block}__input`)!;
      expect(getComputedStyle(input).position).toBe('absolute');

      let containing = input.parentElement;
      while (containing && getComputedStyle(containing).position === 'static') containing = containing.parentElement;
      expect(containing?.classList.contains(block)).toBe(true);
      fixture.destroy();
    });
  }
});

/**
 * The same for every box hidden by clipping: with no positioned ancestor in its
 * own component it lies against an outer box, and stretches a scrolling dialog
 * or page it sits low in.
 */
const CONTAINERS: Readonly<Record<string, readonly string[]>> = {
  '.wr-avatar__content': ['.wr-avatar'],
  '.wr-avatar__initials': ['.wr-avatar'],
  '.wr-badge__label': ['.wr-badge'],
  '.wr-blur-reveal__sr': ['.wr-blur-reveal--run'],
  '.wr-bottom-nav__sr': ['.wr-bottom-nav__item', '.wr-bottom-nav__row'],
  '.wr-calendar__sr-only': ['.wr-calendar__header'],
  '.wr-carousel__live': ['.wr-carousel'],
  '.wr-chart-legend__sr-only': ['.wr-chart-legend__item'],
  '.wr-chart-state__label': ['.wr-chart-state'],
  '.wr-checkbox__input': ['.wr-checkbox'],
  '.wr-command-palette__sr-only': ['.wr-command-palette__panel'],
  '.wr-copy-value__status': ['.wr-copy-value'],
  '.wr-counter__sr-only': ['.wr-counter'],
  '.wr-date-picker__sr-only': ['.wr-date-picker'],
  '.wr-date-range-picker__sr-only': ['.wr-date-range-picker'],
  '.wr-decode__sr': ['.wr-decode--run'],
  '.wr-editor__sr-only': ['.wr-editor'],
  '.wr-event-calendar__sr-only': ['.wr-event-calendar__cell', '.wr-event-calendar__nav'],
  '.wr-file-upload__announce': ['.wr-file-upload'],
  '.wr-file-upload__picker': ['.wr-file-upload'],
  '.wr-graph__sr-only': ['.wr-graph__node'],
  '.wr-image-cropper__sr-only': ['.wr-image-cropper__canvas'],
  '.wr-load-state__announce': ['.wr-load-state'],
  '.wr-radio__input': ['.wr-radio'],
  '.wr-reveal__sr': ['.wr-reveal'],
  '.wr-rotate-reveal__sr': ['.wr-rotate-reveal'],
  '.wr-select__status': ['.wr-select__trigger--search', '.wr-select__trigger--tag'],
  '.wr-sidebar__meta': ['.wr-sidebar__row'],
  '.wr-sidebar__sr': ['.wr-sidebar__row'],
  '.wr-sidebar__title': ['.wr-sidebar__row'],
  '.wr-sortable-list__sr-only': ['.wr-sortable-list'],
  '.wr-statistic__final': ['.wr-statistic--pressable'],
  '.wr-stepper__label': ['.wr-stepper__header-button'],
  '.wr-stepper__sr-only': ['.wr-stepper__header-button'],
  '.wr-switch__input': ['.wr-switch'],
  '.wr-table__selection-status': ['.wr-table__selection'],
  '.wr-table__sr-only': ['.wr-table', '.wr-table__loading', '.wr-table__loading-bar'],
  '.wr-time-picker__sr-only': ['.wr-time-picker'],
  '.wr-tree__sr-only': ['.wr-tree', '.wr-tree-panel'],
  '.wr-typewriter__sr': ['.wr-typewriter'],
  '.wr-window__sr-only': ['.wr-window'],
};

/** Contained by what the template is put in: an overlay pane, or `<body>` itself. */
const OUTSIDE = ['.wr-lightbox-viewer__status', '.wr-mention__status'];

/** Itself the hidden box, a child of whichever chart draws it. */
const CHART_TABLE = '.wr-chart-table';

function entries(dir: string): string[] {
  return readdirSync(dir).flatMap(name => {
    const path = join(dir, name);
    if (name === 'node_modules' || name === 'themes' || !statSync(path).isDirectory()) return [];
    const own = existsSync(join(path, 'styles/_index.scss'));
    return [...(own ? [relative(LIB, path)] : []), ...entries(path)];
  });
}

describe('a visually hidden box', () => {
  const hidden = new Set<string>();
  const positioned = new Set<string>();

  beforeAll(() => {
    for (const entry of entries(LIB)) {
      for (const rule of sheet(entry)) {
        const own = declarations(rule.body);
        const position = own.get('position') ?? '';
        if (!/^(relative|absolute|fixed|sticky)$/.test(position)) continue;
        const clipped = (own.get('clip') ?? '').startsWith('rect') || own.get('clip-path') === 'inset(50%)';
        // A `:where()` list is several boxes, written so to weigh nothing.
        for (const bare of selectors(rule.selector.replace(/^:where\((.*)\)$/, '$1'))) {
          positioned.add(bare);
          if (!clipped) continue;
          const name = bare.replace(/:not\([^)]*\)/g, '').match(/\.wr-[\w-]+/g);
          if (name) hidden.add(name[name.length - 1]);
        }
      }
    }
  }, 120_000);

  it('is listed with what contains it', () => {
    expect([...hidden].sort()).toEqual([...Object.keys(CONTAINERS), ...OUTSIDE, CHART_TABLE].sort());
  });

  it('has a positioned box of its own component around it', () => {
    const loose = Object.values(CONTAINERS)
      .flat()
      .filter(container => !positioned.has(container));

    expect([...new Set(loose)]).toEqual([]);
  });

  it('is contained by every chart that draws a data table', () => {
    const charts = readdirSync(join(LIB, 'charts')).filter(name => {
      const template = join(LIB, 'charts', name, `${name}.html`);
      return existsSync(template) && readFileSync(template, 'utf8').includes('<wr-chart-table');
    });

    expect(charts.length).toBeGreaterThan(10);
    expect(charts.filter(name => !positioned.has(`.wr-${name}`))).toEqual([]);
  });
});
