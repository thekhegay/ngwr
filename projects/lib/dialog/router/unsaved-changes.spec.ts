/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Location } from '@angular/common';
import { Component, PLATFORM_ID, computed, inject, provideZonelessChangeDetection, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router, type Routes, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import type { WrUnsavedChanges } from './types';
import { wrUnsavedChangesGuard, wrWarnBeforeUnload } from './unsaved-changes';

@Component({ template: `<p>editor</p>` })
class Editor implements WrUnsavedChanges {
  readonly draft = signal('');
  readonly wrHasUnsavedChanges = computed(() => this.draft() !== '');

  constructor() {
    wrWarnBeforeUnload(this.wrHasUnsavedChanges);
  }
}

@Component({ template: `<p>list</p>` })
class List {}

/** The words the question function reads at the moment of asking. */
class Words {
  title = 'Leave without saving?';
}

const question = { title: 'Leave without saving?', message: 'Your changes will be lost.', confirmLabel: 'Leave' };

const routesWith = (guard = wrUnsavedChangesGuard(question)): Routes => [
  { path: 'edit', component: Editor, canDeactivate: [guard] },
  { path: 'list', component: List, canDeactivate: [guard] },
  { path: 'other', component: List },
];

/** Lets the router reach the guard, then renders the dialog it opened. */
const settle = async (): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve));
  TestBed.tick();
};
const dialogs = (): NodeListOf<HTMLElement> => document.querySelectorAll<HTMLElement>('.wr-dialog-confirm');
const answer = (which: 'confirm' | 'cancel'): void =>
  document.querySelector<HTMLElement>(`.wr-dialog-confirm__action--${which}`)!.click();

describe('wrUnsavedChangesGuard', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  const setup = async (
    routes: Routes = routesWith(),
    providers: unknown[] = []
  ): Promise<{ harness: RouterTestingHarness; editor: Editor; router: Router }> => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter(routes), ...(providers as never[])],
    });
    const harness = await RouterTestingHarness.create();
    const editor = await harness.navigateByUrl('/edit', Editor);
    return { harness, editor, router: TestBed.inject(Router) };
  };

  it('leaves without asking while nothing is unsaved', async () => {
    const { router } = await setup();

    expect(await router.navigateByUrl('/other')).toBe(true);
    expect(dialogs().length).toBe(0);
    expect(router.url).toBe('/other');
  });

  it('asks with the given copy and stays on cancel, the page as it was', async () => {
    const { harness, editor, router } = await setup();
    editor.draft.set('typed');

    const navigation = router.navigateByUrl('/other');
    await settle();

    const dialog = document.querySelector<HTMLElement>('.wr-dialog-confirm')!;
    expect(dialog.textContent).toContain('Leave without saving?');
    expect(dialog.textContent).toContain('Your changes will be lost.');
    expect(document.querySelector('.wr-dialog-confirm__action--confirm')!.textContent).toContain('Leave');

    answer('cancel');

    expect(await navigation).toBe(false);
    expect(router.url).toBe('/edit');
    expect(harness.routeNativeElement?.textContent).toBe('editor');
    expect(editor.draft()).toBe('typed');
  });

  it('leaves on confirm', async () => {
    const { harness, editor, router } = await setup();
    editor.draft.set('typed');

    const navigation = router.navigateByUrl('/other');
    await settle();
    answer('confirm');

    expect(await navigation).toBe(true);
    expect(router.url).toBe('/other');
    await settle();
    expect(harness.routeNativeElement?.textContent).toBe('list');
    expect(dialogs().length).toBe(0);
  });

  it('stays on Escape', async () => {
    const { editor, router } = await setup();
    editor.draft.set('typed');

    const navigation = router.navigateByUrl('/other');
    await settle();
    document
      .querySelector<HTMLElement>('.wr-dialog-panel')!
      .dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true, cancelable: true }));

    expect(await navigation).toBe(false);
    expect(router.url).toBe('/edit');
  });

  it('asks once when a second navigation starts under the open question', async () => {
    const { editor, router } = await setup();
    editor.draft.set('typed');

    const first = router.navigateByUrl('/other');
    await settle();
    const second = router.navigateByUrl('/list');
    await settle();

    expect(dialogs().length).toBe(1);
    answer('confirm');

    expect(await first).toBe(false);
    expect(await second).toBe(true);
    expect(router.url).toBe('/list');
  });

  it('keeps the question open on Back, and its answer decides the Back', async () => {
    const { harness, router } = await setup();
    await harness.navigateByUrl('/other');
    const editor = await harness.navigateByUrl('/edit', Editor);
    editor.draft.set('typed');
    // What bootstrapping does in an app: the router follows Back.
    router.setUpLocationChangeListener();

    void router.navigateByUrl('/list');
    await settle();
    const asked = dialogs()[0];
    TestBed.inject(Location).back();
    await settle();

    // The same question, never closed and asked again.
    expect([...dialogs()]).toEqual([asked]);
    answer('confirm');
    await settle();
    expect(router.url).toBe('/other');
  });

  it('asks again on the next leave after a stay', async () => {
    const { editor, router } = await setup();
    editor.draft.set('typed');

    const first = router.navigateByUrl('/other');
    await settle();
    answer('cancel');
    await first;
    await settle();

    const second = router.navigateByUrl('/other');
    await settle();
    expect(dialogs().length).toBe(1);
    answer('confirm');
    expect(await second).toBe(true);
  });

  it('lets a component without the member leave freely', async () => {
    const { harness, router } = await setup();
    await harness.navigateByUrl('/list');

    expect(await router.navigateByUrl('/other')).toBe(true);
    expect(dialogs().length).toBe(0);
  });

  it('calls a question function in the injection context, each time it asks', async () => {
    const guard = wrUnsavedChangesGuard(() => ({ title: inject(Words).title }));
    const { editor, router } = await setup(routesWith(guard), [Words]);
    editor.draft.set('typed');

    const first = router.navigateByUrl('/other');
    await settle();
    expect(document.querySelector('.wr-dialog-confirm')!.textContent).toContain('Leave without saving?');
    answer('cancel');
    await first;
    await settle();

    TestBed.inject(Words).title = 'Уйти без сохранения?';
    const second = router.navigateByUrl('/other');
    await settle();
    expect(document.querySelector('.wr-dialog-confirm')!.textContent).toContain('Уйти без сохранения?');
    answer('cancel');
    await second;
  });

  it('stays on the server, where nothing can answer', async () => {
    const { editor, router } = await setup(routesWith(), [{ provide: PLATFORM_ID, useValue: 'server' }]);
    editor.draft.set('typed');

    expect(await router.navigateByUrl('/other')).toBe(false);
    expect(dialogs().length).toBe(0);
  });
});

describe('wrWarnBeforeUnload', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    TestBed.resetTestingModule();
  });

  const setup = async (providers: unknown[] = []): Promise<{ harness: RouterTestingHarness; editor: Editor }> => {
    TestBed.configureTestingModule({
      providers: [provideZonelessChangeDetection(), provideRouter(routesWith()), ...(providers as never[])],
    });
    const harness = await RouterTestingHarness.create();
    return { harness, editor: await harness.navigateByUrl('/edit', Editor) };
  };

  /** Whether the browser would ask: a cancelable `beforeunload` that something prevented. */
  const asks = (): boolean => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

  it('asks only while there are unsaved changes', async () => {
    const { editor } = await setup();
    expect(asks()).toBe(false);

    editor.draft.set('typed');
    TestBed.tick();
    expect(asks()).toBe(true);

    editor.draft.set('');
    TestBed.tick();
    expect(asks()).toBe(false);
  });

  it('holds no listener while nothing is unsaved', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const { editor } = await setup();
    const armed = (): number => add.mock.calls.filter(([type]) => type === 'beforeunload').length;

    expect(armed()).toBe(0);
    editor.draft.set('typed');
    TestBed.tick();
    expect(armed()).toBe(1);
  });

  it('stops asking once the page is left', async () => {
    const { harness, editor } = await setup();
    editor.draft.set('typed');
    TestBed.tick();

    const navigation = TestBed.inject(Router).navigateByUrl('/other');
    await settle();
    answer('confirm');
    await navigation;
    harness.detectChanges();

    expect(asks()).toBe(false);
  });

  it('does nothing on the server', async () => {
    const add = vi.spyOn(window, 'addEventListener');
    const { editor } = await setup([{ provide: PLATFORM_ID, useValue: 'server' }]);
    editor.draft.set('typed');
    TestBed.tick();

    expect(add.mock.calls.some(([type]) => type === 'beforeunload')).toBe(false);
    expect(asks()).toBe(false);
  });

  it('throws outside an injection context', () => {
    expect(() => wrWarnBeforeUnload(() => true)).toThrow();
  });
});
