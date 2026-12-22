import { type DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrTheme } from 'ngwr/theme';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WornTheme } from './worn-theme';

const root = document.documentElement;
const shown = (): string | null => root.getAttribute('data-wr-theme');

/** A page that can be left. */
function page(): { readonly ref: DestroyRef; leave: () => void } {
  const gone: (() => void)[] = [];
  const ref = { destroyed: false, onDestroy: (run: () => void) => (gone.push(run), () => undefined) };
  return { ref: ref, leave: () => gone.forEach(run => run()) };
}

describe('WornTheme', () => {
  const clear = (): void => {
    localStorage.clear();
    root.removeAttribute('data-wr-theme');
    root.removeAttribute('data-ngwr-worn');
  };
  beforeEach(clear);
  afterEach(clear);

  it('puts a theme on for the page and gives the picked one back, storing nothing', () => {
    const worn = TestBed.inject(WornTheme);
    const theme = TestBed.inject(WrTheme);
    theme.setName('ramsive');
    TestBed.tick();
    const stored = localStorage.getItem('wr-theme-name');

    const open = page();
    worn.wear('brockinger', open.ref);
    TestBed.tick();
    expect(shown()).toBe('brockinger');
    expect(theme.name()).toBe('ramsive');
    expect(localStorage.getItem('wr-theme-name')).toBe(stored);

    open.leave();
    expect(shown()).toBe('ramsive');
  });

  it('does not take the theme of a prerendered page for the picked one', () => {
    root.setAttribute('data-wr-theme', 'brockinger');
    root.setAttribute('data-ngwr-worn', 'brockinger');

    const worn = TestBed.inject(WornTheme);
    TestBed.tick();
    expect(shown()).toBe('brockinger');
    expect(TestBed.inject(WrTheme).name()).toBeNull();

    const open = page();
    worn.wear('brockinger', open.ref);
    open.leave();
    expect(shown()).toBeNull();
  });

  it('comes off when another theme is picked, and leaving does not bring anything back', () => {
    const worn = TestBed.inject(WornTheme);
    const open = page();
    worn.wear('brockinger', open.ref);
    TestBed.inject(WrTheme).setName('ramsive');
    TestBed.tick();
    expect(shown()).toBe('ramsive');

    open.leave();
    expect(shown()).toBe('ramsive');
  });

  it('hands over from one such page to the next', () => {
    const worn = TestBed.inject(WornTheme);
    const first = page();
    const second = page();
    worn.wear('brockinger', first.ref);
    worn.wear('ramsive', second.ref);
    first.leave();
    expect(shown()).toBe('ramsive');
    second.leave();
    expect(shown()).toBeNull();
  });
});
