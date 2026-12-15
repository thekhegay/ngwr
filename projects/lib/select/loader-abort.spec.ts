import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { Observable } from 'rxjs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrSelect } from './select';
import type { WrSelectSearchLoader } from './types';

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="search" ariaLabel="City" [debounceMs]="0" [loader]="load()" />`,
})
class Host {
  readonly load = signal<WrSelectSearchLoader<string> | null>(null);
}

/** The `AbortSignal` handed to `[loader]`, the second argument of the call. */
describe('WrSelect loader abort signal', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const field = (): HTMLInputElement => root().querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const options = (): string[] =>
    [...document.querySelectorAll<HTMLElement>('.wr-option')].map(o => o.textContent.trim());
  const errorRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__error');

  /** The `timer(0)` debounce, then the loader's microtasks. Faked, so a loaded machine cannot reorder them. */
  const turn = async (): Promise<void> => {
    await vi.advanceTimersByTimeAsync(0);
    fixture.detectChanges();
  };
  const type = async (text: string): Promise<void> => {
    field().value = text;
    field().dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    await turn();
  };

  const mount = (load: WrSelectSearchLoader<string>): void => {
    fixture.componentInstance.load.set(load);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
  };

  /** A loader that never answers, and the signal of each call. */
  const hanging = (): { load: WrSelectSearchLoader<string>; signals: AbortSignal[] } => {
    const signals: AbortSignal[] = [];
    return {
      signals,
      load: (_query, { signal }) => {
        signals.push(signal);
        return new Promise<readonly string[]>(() => undefined);
      },
    };
  };

  beforeEach(() => {
    vi.useFakeTimers({
      toFake: [
        'setTimeout',
        'clearTimeout',
        'setInterval',
        'clearInterval',
        'requestAnimationFrame',
        'cancelAnimationFrame',
      ],
    });
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('aborts a pending call when a newer search replaces it', async () => {
    const { load, signals } = hanging();
    mount(load);

    await type('a');
    expect(signals.map(signal => signal.aborted)).toEqual([false]);

    await type('ab');
    expect(signals.map(signal => signal.aborted)).toEqual([true, false]);
  });

  it('aborts a pending call when the select is destroyed', async () => {
    const { load, signals } = hanging();
    mount(load);
    await type('a');

    fixture.destroy();

    expect(signals.map(signal => signal.aborted)).toEqual([true]);
  });

  it('never aborts a call that has answered', async () => {
    const signals: AbortSignal[] = [];
    mount((query, { signal }) => {
      signals.push(signal);
      return Promise.resolve([`item for ${query}`]);
    });

    await type('a');
    await type('ab');
    expect(options()).toEqual(['item for ab']);
    fixture.destroy();

    expect(signals.map(signal => signal.aborted)).toEqual([false, false]);
  });

  it('never aborts a call that has failed', async () => {
    const signals: AbortSignal[] = [];
    mount((query, { signal }) => {
      signals.push(signal);
      return query === 'a' ? Promise.reject(new Error('offline')) : Promise.resolve([query]);
    });

    await type('a');
    expect(errorRow()).not.toBeNull();
    await type('ab');

    expect(signals.map(signal => signal.aborted)).toEqual([false, false]);
  });

  it('shows no failed load and logs nothing when the aborted call rejects', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const rejected: string[] = [];
    // What `fetch(url, { signal })` does: it rejects with an `AbortError` once aborted.
    mount((query, { signal }) =>
      query === 'ab'
        ? Promise.resolve(['item for ab'])
        : new Promise<readonly string[]>((_resolve, reject) =>
            signal.addEventListener('abort', () => {
              rejected.push(query);
              reject(new DOMException('The operation was aborted.', 'AbortError'));
            })
          )
    );

    await type('a');
    await type('ab');
    await turn();

    expect(rejected).toEqual(['a']);
    expect(errorRow()).toBeNull();
    expect(options()).toEqual(['item for ab']);

    await type('abc');
    fixture.destroy();
    await vi.advanceTimersByTimeAsync(0);

    expect(rejected).toEqual(['a', 'abc']);
    expect(error).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
    error.mockRestore();
    warn.mockRestore();
  });

  it('still takes a loader that declares the query alone', async () => {
    const load: WrSelectSearchLoader<string> = query => [`item for ${query}`];
    mount(load);

    await type('a');

    expect(options()).toEqual(['item for a']);
  });

  it('unsubscribes from an Observable loader when a newer search replaces it, and on destroy', async () => {
    const closed: string[] = [];
    mount(
      query =>
        new Observable<readonly string[]>(() => () => {
          closed.push(query);
        })
    );

    await type('a');
    expect(closed).toEqual([]);

    await type('ab');
    expect(closed).toEqual(['a']);

    fixture.destroy();
    expect(closed).toEqual(['a', 'ab']);
  });
});
