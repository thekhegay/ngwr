/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { describe, expect, it } from 'vitest';

import { declarations, selectors, themeSheet } from './spec-theme';

const THEMES = [
  'beckston',
  'brockinger',
  'danneburn',
  'howlivan',
  'imhof',
  'kare',
  'ramsive',
  'ratzlaff',
  'rodkovsky',
  'tanakoike',
  'tufte',
  'yamaeda',
];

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
  it('howlivan rims it apart from a slide of its own colour', () => {
    const dot = setOn('howlivan', /\.wr-carousel__dot--active$/);
    expect(dot.get('--wr-carousel-dot-edge')).toBe('var(--wr-howlivan-card)');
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
