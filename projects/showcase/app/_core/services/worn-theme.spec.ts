import { type DestroyRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrTheme } from 'ngwr/theme';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { ThemeStyles } from './theme-styles';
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
  /** Themes whose stylesheet has not come yet, and what waits for each. */
  const missing = new Map<string, (() => void)[]>();
  const arrive = async (name: string): Promise<void> => {
    const waiting = missing.get(name) ?? [];
    missing.delete(name);
    waiting.forEach(run => run());
    await Promise.resolve();
  };
  const styles = {
    has: (name: string): boolean => !missing.has(name),
    load: (name: string): Promise<void> => new Promise(resolve => missing.get(name)?.push(resolve)),
  };

  const clear = (): void => {
    localStorage.clear();
    root.removeAttribute('data-wr-theme');
    root.removeAttribute('data-ngwr-worn');
    missing.clear();
  };
  beforeEach(() => {
    clear();
    TestBed.configureTestingModule({ providers: [{ provide: ThemeStyles, useValue: styles }] });
  });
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

  it('stays on when another theme is picked, which shows once the page is left', () => {
    const worn = TestBed.inject(WornTheme);
    const theme = TestBed.inject(WrTheme);
    const open = page();
    worn.wear('brockinger', open.ref);
    for (const pick of ['ramsive', null, 'brockinger', 'ramsive'] as const) {
      theme.setName(pick);
      TestBed.tick();
      expect(shown()).toBe('brockinger');
      expect(worn.name()).toBe('brockinger');
    }

    open.leave();
    expect(shown()).toBe('ramsive');
    expect(worn.name()).toBeNull();
  });

  it('asks for the stylesheet of a pick while the page still wears its own', () => {
    TestBed.inject(WornTheme).wear('brockinger', page().ref);
    missing.set('ramsive', []);
    TestBed.inject(WrTheme).setName('ramsive');
    TestBed.tick();
    expect(missing.get('ramsive')).toHaveLength(1);
    expect(shown()).toBe('brockinger');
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

  it('keeps the look it has until the stylesheet of the picked theme is here', async () => {
    TestBed.inject(WornTheme);
    const theme = TestBed.inject(WrTheme);
    theme.setName('ramsive');
    TestBed.tick();

    missing.set('brockinger', []);
    theme.setName('brockinger');
    TestBed.tick();
    expect(shown()).toBe('ramsive');

    await arrive('brockinger');
    expect(shown()).toBe('brockinger');
  });

  it('ignores a stylesheet that comes after another theme was picked', async () => {
    TestBed.inject(WornTheme);
    const theme = TestBed.inject(WrTheme);
    missing.set('brockinger', []);
    theme.setName('brockinger');
    TestBed.tick();
    theme.setName(null);
    TestBed.tick();

    await arrive('brockinger');
    expect(shown()).toBeNull();
  });
});
