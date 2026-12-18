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
