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

import { WrDialog } from './dialog';
import { WrDialogRef } from './dialog-ref';
import { WrDialogContent, WrDialogTitle } from './directives';

/** A part of the dialog that holds it while it saves, and can leave before the dialog does. */
@Component({ selector: 'wr-test-section', template: 'Section' })
class Section {
  readonly saving = signal(true);

  constructor() {
    inject<WrDialogRef<unknown>>(WrDialogRef).keepOpenWhile(this.saving);
  }
}

@Component({
  imports: [WrDialogTitle, WrDialogContent, Section],
  template: `
    <h2 wrDialogTitle>Edit</h2>
    <div wrDialogContent>
      @if (section()) {
        <wr-test-section />
      }
    </div>
  `,
})
class Content {
  readonly section = signal(false);
}

@Component({ template: '' })
class Host {
  readonly dialog = inject(WrDialog);
}

describe('WrDialogRef.keepOpenWhile release', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dialog-panel');
  const backdrop = (): HTMLElement => document.querySelector<HTMLElement>('.wr-dialog-backdrop')!;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };

  const open = async (): Promise<WrDialogRef<Content>> => {
    const ref = fixture.componentInstance.dialog.open(Content);
    await settle();
    return ref;
  };

  /** Whether a backdrop click is refused, which is what a held dialog does. */
  const held = async (): Promise<boolean> => {
    backdrop().click();
    await settle();
    return panel() !== null;
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
  });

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

  it('holds again on a source added after every earlier one was released', async () => {
    const ref = await open();
    ref.keepOpenWhile(signal(true))();
    await settle();

    ref.keepOpenWhile(signal(true));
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

  it('answers a closed dialog with a release that does nothing', async () => {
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
