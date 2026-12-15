import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { wrAction, wrKeyedAction } from 'ngwr/utils';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrPopconfirm } from './popconfirm';
import type { WrPopconfirmAction, WrPopconfirmError } from './types';

/** A promise settled by hand, one per call. */
class Gate {
  private readonly settles: { resolve: () => void; reject: (reason: unknown) => void }[] = [];
  readonly open = (): Promise<void> => new Promise<void>((resolve, reject) => this.settles.push({ resolve, reject }));
  succeed(call = this.settles.length - 1): void {
    this.settles[call].resolve();
  }
  fail(reason: unknown, call = this.settles.length - 1): void {
    this.settles[call].reject(reason);
  }
}

@Component({
  imports: [WrPopconfirm],
  template: `
    @for (row of rows; track row) {
      <button
        type="button"
        wrPopconfirm="Delete this file?"
        [confirmAction]="action()"
        [confirmKey]="row"
        [confirmError]="error()"
        (confirmed)="log.push('confirmed ' + row)"
      >
        Delete {{ row }}
      </button>
    }
  `,
})
class Host {
  readonly rows = ['a', 'b'];
  readonly gate = new Gate();
  readonly keys: string[] = [];
  readonly keyed = wrKeyedAction((key: string) => {
    this.keys.push(key);
    return this.gate.open();
  });
  readonly single = wrAction(() => this.gate.open());
  readonly action = signal<WrPopconfirmAction | null>(this.keyed);
  readonly error = signal<WrPopconfirmError | null>(null);
  readonly log: string[] = [];
}

describe('WrPopconfirm keyed action and failure text', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const triggers = (): HTMLButtonElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLButtonElement>('.wr-popconfirm-trigger'),
  ];
  const panel = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-popconfirm');
  const pane = (): HTMLElement => document.querySelector<HTMLElement>('.wr-popconfirm-overlay')!;
  const confirm = (): HTMLElement => document.querySelector<HTMLElement>('.wr-popconfirm__action--confirm')!;
  const cancel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-popconfirm__action--cancel')!;
  const errorText = (): string | null =>
    document.querySelector<HTMLElement>('.wr-popconfirm__error')?.textContent.trim() ?? null;
  const announced = (): string => document.querySelector('.cdk-live-announcer-element')?.textContent ?? '';

  const click = (el: HTMLElement): void => {
    el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }));
    fixture.detectChanges();
  };

  /** Lets a settled promise reach the directive, then renders what it did. */
  const flush = async (): Promise<void> => {
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
    fixture.detectChanges();
  };

  /** Opens a row's panel and presses Confirm. */
  const start = async (row = 0): Promise<void> => {
    click(triggers()[row]);
    click(confirm());
    await flush();
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  describe('a keyed action', () => {
    it('runs for the key of its row and closes when that run succeeds', async () => {
      await start(1);
      expect(host().keys).toEqual(['b']);
      expect(confirm().getAttribute('aria-busy')).toBe('true');

      host().gate.succeed();
      await flush();

      expect(panel()).toBeNull();
      expect(host().log).toEqual(['confirmed b']);
    });

    it('stays open when the run for its key fails, where a wrapped run() counted as a success', async () => {
      await start(0);
      host().gate.fail(new Error('refused'));
      await flush();

      expect(panel()).not.toBeNull();
      expect(confirm().hasAttribute('aria-busy')).toBe(false);
      expect(host().log).toEqual([]);
    });

    it('reads its own run, whatever another key did in the meantime', async () => {
      await start(0);
      // Another row runs and succeeds after this one failed, which clears the shared `error()`.
      const other = host().keyed.run('b');
      host().gate.fail(new Error('refused'), 0);
      host().gate.succeed(1);
      await other;
      await flush();

      expect(host().keyed.error()).toBeUndefined();
      expect(panel()).not.toBeNull();
      expect(host().log).toEqual([]);
    });

    it('reads a wrapper whose run returns a derived promise by the action error', async () => {
      const keyed = host().keyed;
      host().action.set({ ...keyed, run: (key: string) => keyed.run(key).then(value => value) });
      fixture.detectChanges();
      await start(0);
      host().gate.succeed();
      await flush();
      expect(panel()).toBeNull();
      expect(host().log).toEqual(['confirmed a']);

      await start(1);
      host().gate.fail(new Error('refused'));
      await flush();
      expect(panel()).not.toBeNull();
    });

    it('hands a function in confirmError what that run failed with', async () => {
      host().error.set(error => `Could not delete: ${(error as Error).message}`);
      await start(0);
      host().gate.fail(new Error('in use'));
      await flush();

      expect(errorText()).toBe('Could not delete: in use');
    });
  });

  describe('the failure text', () => {
    beforeEach(() => {
      host().action.set(host().gate.open);
      host().error.set('Could not delete the file');
      fixture.detectChanges();
    });

    it('shows nothing until an action has failed', async () => {
      await start();

      expect(errorText()).toBeNull();
      expect(pane().getAttribute('aria-describedby')!.split(' ')).toHaveLength(1);
    });

    it('shows the text in the panel, describes the dialog by it and reads it out', async () => {
      await start();
      host().gate.fail(new Error('refused'));
      await flush();
      await new Promise(resolve => setTimeout(resolve, 150));

      const error = document.querySelector<HTMLElement>('.wr-popconfirm__error')!;
      expect(error.textContent.trim()).toBe('Could not delete the file');
      expect(pane().getAttribute('aria-describedby')!.split(' ')).toContain(error.id);
      expect(announced()).toBe('Could not delete the file');
    });

    it('takes the text of a function from the rejection, and of a wrAction from its error', async () => {
      host().error.set(error => (error as Error).message);
      await start();
      host().gate.fail(new Error('The file is in use'));
      await flush();
      expect(errorText()).toBe('The file is in use');

      click(cancel());
      host().action.set(host().single);
      fixture.detectChanges();
      await start();
      host().gate.fail(new Error('No network'));
      await flush();
      expect(errorText()).toBe('No network');
    });

    it('clears the text on the next try', async () => {
      await start();
      host().gate.fail(new Error('refused'));
      await flush();

      click(confirm());
      await flush();
      expect(errorText()).toBeNull();
      expect(confirm().getAttribute('aria-busy')).toBe('true');

      host().gate.succeed();
      await flush();
      expect(panel()).toBeNull();
      expect(host().log).toEqual(['confirmed a']);
    });

    it('clears the text when the panel closes', async () => {
      await start();
      host().gate.fail(new Error('refused'));
      await flush();
      click(cancel());

      click(triggers()[0]);
      expect(panel()).not.toBeNull();
      expect(errorText()).toBeNull();
    });

    it('shows no text without confirmError, or when its function returns none', async () => {
      host().error.set(null);
      fixture.detectChanges();
      await start();
      host().gate.fail(new Error('refused'));
      await flush();
      expect(panel()).not.toBeNull();
      expect(errorText()).toBeNull();

      host().error.set(() => null);
      fixture.detectChanges();
      await flush();
      expect(errorText()).toBeNull();
    });
  });
});
