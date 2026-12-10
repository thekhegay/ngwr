import { TestKey } from '@angular/cdk/testing';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, type TemplateRef, inject, signal, viewChild } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { wrRu } from 'ngwr/i18n/ru';
import { WR_WINDOW_REF, WrWindowManager, WrWindowTaskbar } from 'ngwr/window';
import type { WrWindowSlotContext, WrWindowTaskbarShow } from 'ngwr/window';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrWindowHarness } from './wr-window-harness';
import { WrWindowTaskbarHarness } from './wr-window-taskbar-harness';

@Component({ template: '<p class="editor">Draft body</p>' })
class Editor {}

@Component({ template: '<span>Ln {{ line }}</span>' })
class LineStatus {
  readonly ref = inject(WR_WINDOW_REF);
  readonly line = 3;
}

@Component({
  imports: [WrWindowTaskbar],
  template: `
    <wr-window-taskbar [position]="position()" [show]="show()" [maxTabs]="maxTabs()" />
    <ng-template #badge let-ref
      ><b>{{ ref.title() }} · draft</b></ng-template
    >
  `,
})
class Host {
  readonly position = signal<'top' | 'bottom'>('bottom');
  readonly show = signal<WrWindowTaskbarShow>('minimized');
  readonly maxTabs = signal<number | null>(null);
  readonly windows = inject(WrWindowManager);
  readonly badge = viewChild.required<TemplateRef<WrWindowSlotContext>>('badge');
}

/**
 * A window is always a service call — `WrWindow` is not exported — so every window
 * harness comes from the DOCUMENT ROOT loader, while the taskbar is an element in the
 * fixture and comes from the normal one. The container belongs to the TestBed's root
 * injector, so it never outlives this file.
 */
describe('WrWindowHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;
  let rootLoader: ReturnType<typeof TestbedHarnessEnvironment.documentRootLoader>;

  const mount = (providers: unknown[] = []): void => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: providers as never[] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
    rootLoader = TestbedHarnessEnvironment.documentRootLoader(fixture);
  };

  /** Open a window and find it by the title it SHOWS — an untitled one shows the catalog's word. */
  const open = async (
    config: Parameters<WrWindowManager['open']>[1] = {},
    shown = (config.title ?? 'Untitled.md') || 'Untitled'
  ): Promise<WrWindowHarness> => {
    fixture.componentInstance.windows.open(Editor, { title: 'Untitled.md', os: 'windows', ...config });
    await fixture.whenStable();
    return rootLoader.getHarness(WrWindowHarness.with({ title: shown }));
  };

  beforeEach(() => mount());

  afterEach(() => {
    fixture.componentInstance.windows.closeAll();
    fixture.destroy();
  });

  it('is invisible to a fixture-scoped loader and found from the document root', async () => {
    await open();

    expect(await loader.getHarnessOrNull(WrWindowHarness)).toBeNull();
    expect(await rootLoader.getHarnessOrNull(WrWindowHarness)).not.toBeNull();
  });

  it('reads the title, the body and the state it opened in', async () => {
    const win = await open();

    expect(await win.getTitle()).toBe('Untitled.md');
    expect(await win.getBodyText()).toBe('Draft body');
    expect([await win.getState(), await win.isOpen()]).toEqual(['normal', true]);
  });

  it('names an untitled window, in its title bar and as a dialog', async () => {
    const win = await open({ title: '' });

    // `aria-labelledby` used to point at an empty element: a nameless dialog,
    // and a blank title bar beside it.
    expect(await win.getTitle()).toBe('Untitled');
    expect(await win.isLabelledByTitle()).toBe(true);
  });

  it('reads the title-extra and status-bar content it was opened with', async () => {
    const win = await open({ titleExtra: fixture.componentInstance.badge(), statusBar: LineStatus });

    expect(await win.getTitleExtraText()).toBe('Untitled.md · draft');
    expect(await win.getStatusBarText()).toBe('Ln 3');

    const bare = await open({ title: 'Bare' });
    expect([await bare.getTitleExtraText(), await bare.getStatusBarText()]).toEqual(['', '']);
  });

  it('says which window is active', async () => {
    const one = await open({ title: 'One' });
    const two = await open({ title: 'Two' });
    expect([await one.isActive(), await two.isActive()]).toEqual([false, true]);

    await one.focusWindow();

    expect([await one.isActive(), await two.isActive()]).toEqual([true, false]);
  });

  it('moves from the keyboard and announces where it landed', async () => {
    const win = await open({ x: 100, y: 100, width: 320, height: 240 });

    await win.startKeyboardMove();
    expect(await win.getKeyboardMode()).toBe('move');
    await win.host().then(h => h.sendKeys(TestKey.RIGHT_ARROW, TestKey.ENTER));

    expect(await win.getKeyboardMode()).toBeNull();
    expect((await win.getBox()).x).toBe(110);
    expect(await win.getAnnouncement()).toBe('Window moved to 110, 100');
  });

  it('resizes from the keyboard and announces the new size', async () => {
    const win = await open({ x: 100, y: 100, width: 320, height: 240 });

    await win.startKeyboardResize();
    expect(await win.getKeyboardMode()).toBe('resize');
    await win.host().then(h => h.sendKeys(TestKey.RIGHT_ARROW, TestKey.ENTER));

    expect(await win.getKeyboardMode()).toBeNull();
    expect((await win.getBox()).width).toBe(330);
    expect(await win.getAnnouncement()).toBe('Window resized to 330 by 240');
  });

  it('reads the chrome size it was opened with', async () => {
    expect(await (await open({ chromeSize: 'sm' })).getChromeSize()).toBe('sm');
    fixture.componentInstance.windows.closeAll();
    await fixture.whenStable();
    expect(await (await open()).getChromeSize()).toBe('md');
  });

  it('presents itself as a dialog named by its own title', async () => {
    const win = await open();

    expect(await win.getRole()).toBe('dialog');
    expect(await win.isLabelledByTitle()).toBe(true);
    expect(await win.isHiddenFromAssistiveTech()).toBe(false);
  });

  it('minimizes and restores through the same button', async () => {
    const win = await open();
    expect(await win.getMinimizeLabel()).toBe('Minimize');

    await win.minimize();

    // Minimized is a state, not a dismissal: the window is still open.
    expect([await win.getState(), await win.isOpen()]).toEqual(['minimized', true]);
    expect(await win.getMinimizeLabel()).toBe('Restore');

    await win.minimize();
    expect(await win.getState()).toBe('normal');
  });

  it('maximizes, and says "restore down" while it is', async () => {
    const win = await open();
    expect(await win.getMaximizeLabel()).toBe('Maximize');

    await win.maximize();

    expect([await win.getState(), await win.getMaximizeLabel()]).toEqual(['maximized', 'Restore down']);

    await win.maximize();
    expect(await win.getState()).toBe('normal');
  });

  it('maximizes from a double-click on the chrome as well', async () => {
    const win = await open();

    await win.doubleClickChrome();
    expect(await win.getState()).toBe('maximized');
  });

  /**
   * The gesture follows the OPT-OUT, never the button — and the difference is a
   * window nobody can get out of.
   *
   * The Linux chrome hides the maximize button, but `maximized` is reachable
   * there anyway: a snap to the top edge, `ref.maximize()`, a restored layout.
   * Gate the double-click on button visibility and every exit disappears at
   * once — no restore-down button, no minimize button, `startMove` refuses while
   * the state is not `normal`, no resize handles, and the only key handled is
   * Escape, which closes the window instead of restoring it.
   */
  it('restores a maximized Linux window from a double-click, with no button to press', async () => {
    // Maximized through the REF, because the button this chrome hides is exactly
    // the point — a snap to the top edge and a restored layout get here the same
    // way.
    const ref = fixture.componentInstance.windows.open(Editor, { title: 'Snapped', os: 'linux' });
    await fixture.whenStable();
    ref.maximize();
    await fixture.whenStable();

    const win = await rootLoader.getHarness(WrWindowHarness.with({ title: 'Snapped' }));
    expect([await win.getState(), await win.hasMaximizeButton()]).toEqual(['maximized', false]);

    await win.doubleClickChrome();
    expect(await win.getState()).toBe('normal');
  });

  it('honours an explicit opt-out for the gesture too', async () => {
    const win = await open({ showMaximize: false });

    await win.doubleClickChrome();
    expect(await win.getState()).toBe('normal');
  });

  it('translates every chrome label from the catalog', async () => {
    mount([provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }), provideWrI18nStaticLoader({ ru: wrRu })]);
    const win = await open();

    expect([await win.getCloseLabel(), await win.getMinimizeLabel(), await win.getMaximizeLabel()]).toEqual([
      'Закрыть',
      'Свернуть',
      'Развернуть',
    ]);

    await win.minimize();
    expect(await win.getMinimizeLabel()).toBe('Восстановить');
  });

  it('closes from its own button, leaving the harness stale', async () => {
    const win = await open();

    await win.close();
    await fixture.whenStable();

    expect(await win.isOpen()).toBe(false);
    expect(await rootLoader.getHarnessOrNull(WrWindowHarness)).toBeNull();
  });

  it('closes on Escape unless it was told not to', async () => {
    const win = await open();
    await win.sendEscape();
    await fixture.whenStable();
    expect(await rootLoader.getHarnessOrNull(WrWindowHarness)).toBeNull();

    const stubborn = await open({ title: 'Pinned', closeOnEscape: false });
    await stubborn.sendEscape();
    await fixture.whenStable();

    expect(await stubborn.isOpen()).toBe(true);
  });

  it('renders the Linux chrome with the close button only, BY DEFAULT', async () => {
    const win = await open({ os: 'linux' });

    expect(await win.getOs()).toBe('linux');
    expect([await win.hasCloseButton(), await win.hasMinimizeButton(), await win.hasMaximizeButton()]).toEqual([
      true,
      false,
      false,
    ]);
    await expect(win.minimize()).rejects.toThrow(/close-only/);
  });

  /**
   * The default is a CONVENTION, not a rule, and the difference is the whole
   * reason `showMinimize` is tri-state.
   *
   * While it defaulted to `true`, "not set" and "explicitly asked for" were the
   * same value, so the Linux preset had to gate minimize out of the template
   * unconditionally — and `<wr-window-taskbar>` became unreachable on that
   * chrome: `ref.minimize()` still worked and still filed the window into the
   * taskbar, but no user could press anything to get it there.
   */
  it('puts the Linux minimize button back when asked for one', async () => {
    const win = await open({ os: 'linux', showMinimize: true });

    expect([await win.hasCloseButton(), await win.hasMinimizeButton(), await win.hasMaximizeButton()]).toEqual([
      true,
      true,
      false,
    ]);

    await win.minimize();
    expect(await win.getState()).toBe('minimized');
  });

  it('still lets Linux hide the button it never had', async () => {
    // `false` and "unset" resolve the same way HERE, and must: an explicit
    // `false` cannot be turned into a button by a chrome default.
    const win = await open({ os: 'linux', showMinimize: false });

    expect(await win.hasMinimizeButton()).toBe(false);
  });

  it('reaches the taskbar from the Linux chrome once minimize is on', async () => {
    await open({ os: 'linux', showMinimize: true, title: 'Inbox' });
    const rail = await loader.getHarness(WrWindowTaskbarHarness);
    expect(await rail.isEmpty()).toBe(true);

    await (await rootLoader.getHarness(WrWindowHarness.with({ title: 'Inbox' }))).minimize();

    expect(await rail.getTabTitles()).toEqual(['Inbox']);
  });

  it('drops the buttons it was told to hide', async () => {
    const win = await open({ showClose: false, showMaximize: false });

    expect([await win.hasCloseButton(), await win.hasMaximizeButton()]).toEqual([false, false]);
    await expect(win.close()).rejects.toThrow(/showClose: false/);
  });

  it('reads geometry from the inline styles, not from a measured box', async () => {
    const win = await open({ x: 40, y: 60, width: 320, height: 240 });

    expect(await win.getBox()).toEqual({ x: 40, y: 60, width: 320, height: 240 });
  });

  it('renders eight resize handles, and none once maximized', async () => {
    const win = await open();

    expect(await win.isResizable()).toBe(true);
    expect((await win.getResizeHandles()).sort()).toEqual(['b', 'bl', 'br', 'l', 'r', 't', 'tl', 'tr']);

    await win.maximize();

    // A maximized window has no edges to drag, so the handles go away with the state.
    expect([await win.isResizable(), await win.getResizeHandles()]).toEqual([false, []]);
  });

  it('brings a window to the front when it is clicked', async () => {
    const first = await open({ title: 'One' });
    const second = await open({ title: 'Two' });

    expect(await second.getZIndex()).toBeGreaterThan(await first.getZIndex());

    await first.focusWindow();

    expect(await first.getZIndex()).toBeGreaterThan(await second.getZIndex());
  });

  it('keeps each window to its own content', async () => {
    await open({ title: 'One' });
    await open({ title: 'Two' });

    const one = await rootLoader.getHarness(WrWindowHarness.with({ title: 'One' }));
    const two = await rootLoader.getHarness(WrWindowHarness.with({ title: 'Two' }));

    expect([await one.getTitle(), await two.getTitle()]).toEqual(['One', 'Two']);
    expect([await one.isLabelledByTitle(), await two.isLabelledByTitle()]).toEqual([true, true]);
  });

  it('matches on the title and the state', async () => {
    const win = await open();

    expect(await rootLoader.getHarnessOrNull(WrWindowHarness.with({ state: 'normal' }))).not.toBeNull();
    expect(await rootLoader.getHarnessOrNull(WrWindowHarness.with({ state: 'minimized' }))).toBeNull();

    await win.minimize();
    expect(await rootLoader.getHarnessOrNull(WrWindowHarness.with({ state: 'minimized' }))).not.toBeNull();
  });

  describe('the taskbar', () => {
    const taskbar = (): Promise<WrWindowTaskbarHarness> => loader.getHarness(WrWindowTaskbarHarness);

    it('is an element in the fixture, and empty until something is minimized', async () => {
      const rail = await taskbar();

      expect([await rail.isEmpty(), await rail.getTabTitles()]).toEqual([true, []]);
      expect([await rail.getPosition(), await rail.getRailLabel()]).toEqual(['bottom', 'Minimized windows']);

      await (await open()).minimize();

      expect([await rail.isEmpty(), await rail.getTabTitles()]).toEqual([false, ['Untitled.md']]);
    });

    it('names a tab for the window it restores', async () => {
      await (await open()).minimize();

      expect(await (await taskbar()).getRestoreLabel('Untitled.md')).toBe('Restore Untitled.md');
    });

    it('names an untitled window rather than leaving the tab blank', async () => {
      await (await open({ title: '' })).minimize();

      const rail = await taskbar();
      expect(await rail.getTabTitles()).toEqual(['Untitled']);
      expect(await rail.getRestoreLabel('Untitled')).toBe('Restore Untitled');
    });

    it('restores a window from its tab', async () => {
      const win = await open();
      await win.minimize();

      await (await taskbar()).restore('Untitled.md');

      expect([await win.getState(), await (await taskbar()).isEmpty()]).toEqual(['normal', true]);
    });

    it('closes a window from the tab glyph WITHOUT restoring it first', async () => {
      const win = await open();
      await win.minimize();

      await (await taskbar()).closeTab('Untitled.md');
      await fixture.whenStable();

      expect(await win.isOpen()).toBe(false);
      expect(await rootLoader.getHarnessOrNull(WrWindowHarness)).toBeNull();
    });

    /**
     * The close used to be a `role="button"` span with `tabindex="0"` INSIDE the
     * tab's own `<button>` — interactive content inside interactive content,
     * which no gate could see: a tab exists only while a window is minimized,
     * and the a11y sweep reads prerendered HTML, where the rail is not there.
     * The 16×16 hit area came out of the same markup and is fixed by the same
     * edit; 24 is what WCAG 2.5.8 asks of a pointer target.
     */
    it('keeps the two controls as siblings, both real buttons', async () => {
      await (await open()).minimize();

      const rail = (fixture.nativeElement as HTMLElement).querySelector('.wr-window-taskbar')!;
      const pill = rail.querySelector('.wr-window-taskbar__tab')!;
      const restore = pill.querySelector('.wr-window-taskbar__tab-restore')!;
      const close = pill.querySelector('.wr-window-taskbar__tab-close')!;

      expect(pill.tagName).toBe('DIV');
      expect([restore.tagName, close.tagName]).toEqual(['BUTTON', 'BUTTON']);
      expect(restore.contains(close), 'the close is nested inside the tab button again').toBe(false);
      // Neither may carry a redundant role — a `<button role="button">` is the
      // same defect wearing a different hat.
      expect([restore.getAttribute('role'), close.getAttribute('role')]).toEqual([null, null]);
      // One Tab stop for the whole rail, the toolbar pattern: the restore
      // button holds it and the close button is reached with the arrows.
      expect([restore.getAttribute('tabindex'), close.getAttribute('tabindex')]).toEqual(['0', '-1']);
    });

    it('names what the rail holds when a tab is not there', async () => {
      const rail = await taskbar();
      await expect(rail.restore('Nope')).rejects.toThrow(/no window is minimized/);

      await (await open()).minimize();
      await expect(rail.restore('Nope')).rejects.toThrow(/Untitled\.md/);
    });

    it('translates the rail and its tabs', async () => {
      mount([
        provideWrI18n({ defaultLocale: 'ru', availableLocales: ['ru'] }),
        provideWrI18nStaticLoader({ ru: wrRu }),
      ]);
      await (await open({ title: '' }, 'Без названия')).minimize();

      const rail = await taskbar();
      expect(await rail.getRailLabel()).toBe('Свёрнутые окна');
      expect(await rail.getTabTitles()).toEqual(['Без названия']);
      expect(await rail.getRestoreLabel('Без названия')).toBe('Восстановить Без названия');
    });

    it('lists every open window with show="all", the active one marked', async () => {
      fixture.componentInstance.show.set('all');
      await open({ title: 'One' });
      await open({ title: 'Two' });
      const rail = await taskbar();

      expect(await rail.getTabTitles()).toEqual(['One', 'Two']);
      expect(await rail.getRailLabel()).toBe('Open windows');
      expect([await rail.getActiveTabTitle(), await rail.isTabPressed('Two')]).toEqual(['Two', true]);

      await rail.restore('One');
      expect(await rail.getActiveTabTitle()).toBe('One');

      // The active window's own tab minimizes it.
      await rail.restore('One');
      const one = await rootLoader.getHarness(WrWindowHarness.with({ title: 'One' }));
      expect([await one.getState(), await rail.getActiveTabTitle()]).toEqual(['minimized', null]);
    });

    it('reads what is folded under "+N" without leaving the menu open', async () => {
      fixture.componentInstance.maxTabs.set(1);
      for (const title of ['One', 'Two', 'Three']) await (await open({ title })).minimize();
      const rail = await taskbar();

      expect(await rail.getTabTitles()).toEqual(['One']);
      expect(await rail.getFoldedCount()).toBe(2);
      expect(await rail.getFoldedTitles()).toEqual(['Two', 'Three']);
      const more = (fixture.nativeElement as HTMLElement).querySelector('.wr-window-taskbar__more')!;
      expect(more.getAttribute('aria-expanded')).toBe('false');

      await rail.restoreFolded('Three');
      const three = await rootLoader.getHarness(WrWindowHarness.with({ title: 'Three' }));
      expect([await three.getState(), await rail.getFoldedTitles()]).toEqual(['normal', ['Two']]);
    });

    it('says a tab is folded rather than missing, and that nothing is folded when it is not', async () => {
      const rail = await taskbar();
      expect([await rail.getFoldedCount(), await rail.getFoldedTitles()]).toEqual([0, []]);
      await expect(rail.restoreFolded('One')).rejects.toThrow(/nothing is folded/);

      fixture.componentInstance.maxTabs.set(1);
      for (const title of ['One', 'Two']) await (await open({ title })).minimize();

      await expect(rail.restore('Two')).rejects.toThrow(/folded under "\+1"/);
      await expect(rail.restoreFolded('Nope')).rejects.toThrow(/It holds: Two/);
    });

    it('follows the edge it is pinned to', async () => {
      fixture.componentInstance.position.set('top');
      await fixture.whenStable();

      expect(await (await taskbar()).getPosition()).toBe('top');
    });
  });
});
