import { Component, type EnvironmentProviders, inject } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrDialog } from './dialog';
import { WrDialogContent, WrDialogTitle } from './directives';
import type { WrDialogOptions } from './types';
import { withDialog } from './with-dialog';

const PHONE = '(max-width: 40rem)';
const NARROW = '(max-width: 60rem)';

@Component({
  imports: [WrDialogTitle, WrDialogContent],
  template: `
    <h2 wrDialogTitle>Rename lamp</h2>
    <div wrDialogContent>Body</div>
  `,
})
class Content {}

@Component({ template: '' })
class Host {
  readonly dialog = inject(WrDialog);
}

/** `sheetAt`: the same dialog as a bottom sheet while a media query matches. */
describe('WrDialog sheetAt', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let resize: (matches: boolean) => Promise<void>;

  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-dialog-panel')!;
  const wrapper = (): HTMLElement => panel().parentElement!;

  const setup = (phone: boolean, providers: EnvironmentProviders[] = []): void => {
    const listeners = new Set<(event: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: query === PHONE && phone,
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
        if (query === PHONE) listeners.add(listener);
      },
      removeEventListener: () => undefined,
    }));
    resize = async matches => {
      listeners.forEach(listener => listener({ matches }));
      fixture.detectChanges();
      await fixture.whenStable();
    };
    // The block strategy restores the scroll position on close; jsdom has no `scroll()`.
    vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };

  const open = async (options: WrDialogOptions = {}): Promise<void> => {
    fixture.componentInstance.dialog.open(Content, options);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('lies on the bottom edge, full width, while the query matches', async () => {
    setup(true);
    await open({ sheetAt: PHONE, width: '24rem', minWidth: '20rem', maxWidth: '30rem' });

    expect(panel().classList).toContain('wr-dialog-panel--sheet');
    expect(wrapper().style.alignItems).toBe('flex-end');
    expect(panel().style.width).toBe('100%');
    expect(panel().style.maxWidth).toBe('100%');
    expect(panel().style.minWidth).toBe('');
  });

  it('is the centred box while the query does not match', async () => {
    setup(false);
    await open({ sheetAt: PHONE, width: '24rem' });

    expect(panel().classList).not.toContain('wr-dialog-panel--sheet');
    expect(wrapper().style.alignItems).toBe('center');
    expect(wrapper().style.justifyContent).toBe('center');
    expect(panel().style.width).toBe('24rem');
  });

  it('follows the query while open, both ways, without closing', async () => {
    setup(false);
    await open({ sheetAt: PHONE, width: '24rem', maxWidth: '30rem' });
    const opened = panel();

    await resize(true);
    expect(panel()).toBe(opened);
    expect(opened.classList).toContain('wr-dialog-panel--sheet');
    expect(wrapper().style.alignItems).toBe('flex-end');
    expect(opened.style.width).toBe('100%');
    expect(opened.style.maxWidth).toBe('100%');

    await resize(false);
    expect(panel()).toBe(opened);
    expect(opened.classList).not.toContain('wr-dialog-panel--sheet');
    expect(wrapper().style.alignItems).toBe('center');
    expect(opened.style.width).toBe('24rem');
    expect(opened.style.maxWidth).toBe('30rem');
  });

  it('stays centred on a phone without the option', async () => {
    setup(true);
    await open({ width: '24rem' });

    expect(panel().classList).not.toContain('wr-dialog-panel--sheet');
    expect(wrapper().style.alignItems).toBe('center');
  });

  it('takes the app default from withDialog, for confirm() too, and null opts one dialog out', async () => {
    setup(true, [provideWr(withDialog({ sheetAt: PHONE }))]);

    void fixture.componentInstance.dialog.confirm({ title: 'Delete lamp?' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(panel().classList).toContain('wr-dialog-panel--sheet');
    panel().querySelector<HTMLElement>('.wr-btn')!.click();
    await fixture.whenStable();

    await open({ sheetAt: null });
    expect(panel().classList).not.toContain('wr-dialog-panel--sheet');
  });

  it('squares the bottom corners and caps the height by its hook', () => {
    const css = compileSass(`@use 'dialog/styles';`);
    const sheet = /\.wr-dialog-panel--sheet\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';

    expect(sheet).toContain('border-end-start-radius: 0');
    expect(sheet).toContain('border-end-end-radius: 0');
    expect(css).toMatch(
      /\.wr-dialog-panel--sheet\.cdk-overlay-pane\s*\{\s*max-height: var\(--wr-dialog-sheet-max-block-size\)/
    );
  });
});

/** `fullscreenAt`: the same dialog over the whole viewport while a media query matches. */
describe('WrDialog fullscreenAt', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let resize: (query: string, matches: boolean) => Promise<void>;

  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-dialog-panel')!;
  const wrapper = (): HTMLElement => panel().parentElement!;

  const setup = (matching: readonly string[], providers: EnvironmentProviders[] = []): void => {
    const listeners = new Map<string, (event: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', (query: string) => ({
      matches: matching.includes(query),
      addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
        listeners.set(query, listener);
      },
      removeEventListener: () => undefined,
    }));
    resize = async (query, matches) => {
      listeners.get(query)!({ matches });
      fixture.detectChanges();
      await fixture.whenStable();
    };
    vi.spyOn(window, 'scroll').mockImplementation(() => undefined);
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  };

  const open = async (options: WrDialogOptions = {}): Promise<void> => {
    fixture.componentInstance.dialog.open(Content, options);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  afterEach(() => {
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const sizes = { width: '24rem', minWidth: '20rem', maxWidth: '30rem', height: '20rem', maxHeight: '25rem' };

  it('spans the viewport and drops every size option', async () => {
    setup([PHONE]);
    await open({ fullscreenAt: PHONE, ...sizes });

    expect(panel().classList).toContain('wr-dialog-panel--fullscreen');
    expect(panel().style.width).toBe('100%');
    expect(panel().style.maxWidth).toBe('100%');
    expect(panel().style.minWidth).toBe('');
    expect(panel().style.height).toBe('');
    expect(panel().style.maxHeight).toBe('');
    expect(wrapper().style.alignItems).toBe('flex-start');
  });

  it('follows the query while open, both ways, without closing', async () => {
    setup([]);
    await open({ fullscreenAt: PHONE, ...sizes });
    const opened = panel();
    expect(opened.style.height).toBe('20rem');

    await resize(PHONE, true);
    expect(panel()).toBe(opened);
    expect(opened.classList).toContain('wr-dialog-panel--fullscreen');
    expect(opened.style.height).toBe('');

    await resize(PHONE, false);
    expect(panel()).toBe(opened);
    expect(opened.classList).not.toContain('wr-dialog-panel--fullscreen');
    expect(wrapper().style.alignItems).toBe('center');
    expect(opened.style.width).toBe('24rem');
    expect(opened.style.height).toBe('20rem');
    expect(opened.style.maxHeight).toBe('25rem');
  });

  it('wins over the sheet while both queries match, and hands back to it', async () => {
    setup([PHONE, NARROW]);
    await open({ sheetAt: NARROW, fullscreenAt: PHONE });

    expect(panel().classList).toContain('wr-dialog-panel--fullscreen');
    expect(panel().classList).not.toContain('wr-dialog-panel--sheet');

    await resize(PHONE, false);
    expect(panel().classList).toContain('wr-dialog-panel--sheet');
    expect(panel().classList).not.toContain('wr-dialog-panel--fullscreen');
    expect(wrapper().style.alignItems).toBe('flex-end');
  });

  it('takes the app default from withDialog, for alert() too, and null opts one dialog out', async () => {
    setup([PHONE], [provideWr(withDialog({ fullscreenAt: PHONE }))]);

    void fixture.componentInstance.dialog.alert({ title: 'Range too large' });
    fixture.detectChanges();
    await fixture.whenStable();
    expect(panel().classList).toContain('wr-dialog-panel--fullscreen');
    panel().querySelector<HTMLElement>('.wr-btn')!.click();
    await fixture.whenStable();

    await open({ fullscreenAt: null });
    expect(panel().classList).not.toContain('wr-dialog-panel--fullscreen');
  });

  it('has no edge, radius or shadow, and covers the dynamic viewport', () => {
    const css = compileSass(`@use 'dialog/styles';`);
    const rule = /\.wr-dialog-panel--fullscreen\s*\{([^}]*)\}/.exec(css)?.[1] ?? '';

    expect(rule).toContain('border: 0');
    expect(rule).toContain('border-radius: 0');
    expect(rule).toContain('box-shadow: none');
    expect(rule).toContain('env(safe-area-inset-top)');
    expect(css).toMatch(/\.wr-dialog-panel--fullscreen\.cdk-overlay-pane\s*\{\s*height: 100dvh;\s*max-height: 100dvh/);
  });
});
