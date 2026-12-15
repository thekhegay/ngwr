import type { DestroyRef } from '@angular/core';
import {
  Component,
  EnvironmentInjector,
  createEnvironmentInjector,
  inject,
  runInInjectionContext,
  signal,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrDrawerManager } from './drawer-manager';
import { WrDrawerRef } from './drawer-ref';

/** A part of the drawer that holds it while it saves, and can leave before the drawer does. */
@Component({ selector: 'wr-test-section', template: 'Section' })
class Section {
  readonly saving = signal(true);

  constructor() {
    inject<WrDrawerRef<unknown>>(WrDrawerRef).keepOpenWhile(this.saving);
  }
}

@Component({
  imports: [Section],
  template: `
    @if (section()) {
      <wr-test-section />
    }
  `,
})
class Content {
  readonly section = signal(false);
}

describe('WrDrawerRef.keepOpenWhile release', () => {
  let manager: WrDrawerManager;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-drawer__panel');
  const backdrop = (): HTMLElement => document.querySelector<HTMLElement>('.wr-drawer-backdrop')!;

  const settle = async (): Promise<void> => {
    TestBed.tick();
    await Promise.resolve();
    TestBed.tick();
  };

  const open = async (): Promise<WrDrawerRef<Content>> => {
    const ref = manager.open<Content>(Content);
    await settle();
    return ref;
  };

  /** Whether a backdrop click is refused, which is what a held drawer does. */
  const held = async (): Promise<boolean> => {
    backdrop().click();
    await settle();
    return panel() !== null;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    manager = TestBed.inject(WrDrawerManager);
  });

  afterEach(() => TestBed.resetTestingModule());

  it('no longer holds on a source that was released while true', async () => {
    const ref = await open();
    const release = ref.keepOpenWhile(signal(true));
    await settle();
    expect(await held()).toBe(true);

    release();
    await settle();
    expect(await held()).toBe(false);
  });

  it('still holds on a second source after the first is released', async () => {
    const ref = await open();
    const first = ref.keepOpenWhile(signal(true));
    const second = ref.keepOpenWhile(signal(true));
    await settle();

    first();
    await settle();
    expect(await held()).toBe(true);

    second();
    await settle();
    expect(await held()).toBe(false);
  });

  it('releases one registration of a source given twice, and the same release only once', async () => {
    const saving = signal(true);
    const ref = await open();
    const first = ref.keepOpenWhile(saving);
    ref.keepOpenWhile(saving);
    await settle();

    first();
    first();
    await settle();
    expect(await held()).toBe(true);
  });

  it('releases a source when the component that added it in its constructor is destroyed', async () => {
    const ref = await open();
    ref.componentInstance.section.set(true);
    await settle();
    expect(await held()).toBe(true);

    // The section leaves with its source still reading true.
    ref.componentInstance.section.set(false);
    await settle();
    expect(await held()).toBe(false);
  });

  it('answers a closed drawer with a release that does nothing', async () => {
    const ref = await open();
    ref.close();
    await settle();

    expect(() => ref.keepOpenWhile(signal(true))()).not.toThrow();
  });

  it('unregisters its destroy hook on a manual release and on close', async () => {
    const off = vi.fn();
    const context = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    vi.spyOn(context as unknown as DestroyRef, 'onDestroy').mockReturnValue(off);
    const ref = await open();

    runInInjectionContext(context, () => ref.keepOpenWhile(signal(true)))();
    expect(off).toHaveBeenCalledTimes(1);

    runInInjectionContext(context, () => ref.keepOpenWhile(signal(true)));
    ref.close();
    expect(off).toHaveBeenCalledTimes(2);
  });
});
