import { Component, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { Observable, Subject, of } from 'rxjs';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrTree } from './tree';
import type { WrTreeChildrenLoader, WrTreeNode } from './types';

const NODES: readonly WrTreeNode[] = [
  { id: 'remote', label: 'Remote', hasChildren: true },
  { id: 'local', label: 'Local', children: [{ id: 'file', label: 'file.txt' }] },
];

const CHILDREN: readonly WrTreeNode[] = [
  { id: 'r1', label: 'One' },
  { id: 'r2', label: 'Two', hasChildren: true },
];

@Component({
  imports: [WrTree],
  template: `
    <wr-tree
      ariaLabel="Files"
      [nodes]="nodes"
      [(expanded)]="expanded"
      [loadChildren]="loader()"
      [loadingLabel]="loadingLabel()"
    />
  `,
})
class Host {
  readonly nodes = NODES;
  readonly expanded = signal<readonly string[]>([]);
  readonly loader = signal<WrTreeChildrenLoader | null>(null);
  readonly loadingLabel = signal<string | null>(null);
}

/** A promise the spec settles by hand, so the loading row can be looked at. */
function deferred<T>(): { promise: Promise<T>; resolve: (value: T) => void; reject: (error: unknown) => void } {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe('WrTree lazy children', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rows = (): HTMLElement[] => Array.from(root().querySelectorAll<HTMLElement>('.wr-tree__row'));
  const labels = (): string[] => rows().map(row => row.querySelector('.wr-tree__label')!.textContent.trim());
  const row = (label: string): HTMLElement => rows()[labels().indexOf(label)];
  const status = (): HTMLElement | null => root().querySelector<HTMLElement>('.wr-tree__status');
  const toggle = (label: string): void => row(label).querySelector<HTMLElement>('button.wr-tree__toggle')!.click();

  /** Renders without `whenStable()`, which waits for the very load a spec is holding open. */
  const render = (): void => {
    fixture.detectChanges();
    fixture.detectChanges();
  };
  const settle = async (): Promise<void> => {
    render();
    await fixture.whenStable();
    render();
  };

  const mount = (loader: WrTreeChildrenLoader | null): void => {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.loader.set(loader);
    render();
  };

  afterEach(() => fixture.destroy());

  it('draws a branch for a node that only says it has children, and loads nothing yet', () => {
    const loader = vi.fn(() => Promise.resolve(CHILDREN));
    mount(loader);

    expect(row('Remote').getAttribute('aria-expanded')).toBe('false');
    expect(row('Remote').querySelector('button.wr-tree__toggle')).not.toBeNull();
    expect(loader).not.toHaveBeenCalled();
  });

  it('shows a loading row and marks the branch busy while the loader runs', () => {
    const pending = deferred<readonly WrTreeNode[]>();
    const loader = vi.fn(() => pending.promise);
    mount(loader);

    toggle('Remote');
    render();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(loader).toHaveBeenCalledWith(NODES[0], { signal: expect.any(AbortSignal) as AbortSignal });
    expect(row('Remote').getAttribute('aria-expanded')).toBe('true');
    expect(row('Remote').getAttribute('aria-busy')).toBe('true');
    expect(status()).not.toBeNull();
    expect(status()!.getAttribute('role')).toBe('treeitem');
    expect(status()!.getAttribute('aria-level')).toBe('2');
    expect(status()!.querySelector('wr-spinner')).not.toBeNull();
    expect(status()!.textContent.trim()).toBe('Loading…');
    // Not a node: the harness and `aria-posinset` count rows of that class.
    expect(labels()).toEqual(['Remote', 'Local']);
  });

  it('takes the loading text from `loadingLabel`', () => {
    mount(() => deferred<readonly WrTreeNode[]>().promise);
    fixture.componentInstance.loadingLabel.set('Fetching');

    toggle('Remote');
    render();

    expect(status()!.textContent.trim()).toBe('Fetching');
  });

  it('renders the children when the loader answers', async () => {
    const pending = deferred<readonly WrTreeNode[]>();
    mount(() => pending.promise);
    toggle('Remote');
    render();

    pending.resolve(CHILDREN);
    await settle();

    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
    expect(status()).toBeNull();
    expect(row('Remote').hasAttribute('aria-busy')).toBe(false);
    expect(row('One').getAttribute('aria-level')).toBe('2');
    // A loaded child can be lazy in its turn.
    expect(row('Two').getAttribute('aria-expanded')).toBe('false');
  });

  it('aborts the signal of a pending load when the tree is destroyed', () => {
    const signals: AbortSignal[] = [];
    mount((_node, { signal }) => {
      signals.push(signal);
      return deferred<readonly WrTreeNode[]>().promise;
    });
    toggle('Remote');
    render();
    expect(signals.map(signal => signal.aborted)).toEqual([false]);

    fixture.destroy();

    expect(signals.map(signal => signal.aborted)).toEqual([true]);
  });

  it('never aborts a load that has answered or failed', async () => {
    const signals: AbortSignal[] = [];
    let fail = true;
    mount((_node, { signal }) => {
      signals.push(signal);
      return fail ? Promise.reject(new Error('offline')) : Promise.resolve(CHILDREN);
    });

    toggle('Remote');
    await settle();
    fail = false;
    status()!.querySelector<HTMLButtonElement>('button.wr-tree__retry')!.click();
    await settle();
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
    fixture.destroy();

    expect(signals.map(signal => signal.aborted)).toEqual([false, false]);
  });

  it('logs nothing when the aborted load rejects', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    let rejected = false;
    // What `fetch(url, { signal })` does: it rejects with an `AbortError` once aborted.
    mount(
      (_node, { signal }) =>
        new Promise<readonly WrTreeNode[]>((_resolve, reject) =>
          signal.addEventListener('abort', () => {
            rejected = true;
            reject(new DOMException('The operation was aborted.', 'AbortError'));
          })
        )
    );
    toggle('Remote');
    render();

    fixture.destroy();
    await new Promise<void>(resolve => setTimeout(resolve, 0));

    expect(rejected).toBe(true);
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it('unsubscribes from an Observable loader when the tree is destroyed', () => {
    let closed = false;
    mount(() => new Observable<readonly WrTreeNode[]>(() => () => (closed = true)));
    toggle('Remote');
    render();
    expect(closed).toBe(false);

    fixture.destroy();

    expect(closed).toBe(true);
  });

  it('loads once: a second expand reads the cache', async () => {
    const loader = vi.fn(() => Promise.resolve(CHILDREN));
    mount(loader);

    toggle('Remote');
    await settle();
    toggle('Remote');
    await settle();
    expect(labels()).toEqual(['Remote', 'Local']);

    toggle('Remote');
    await settle();

    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it('loads a branch that `expanded` opened, with no click', async () => {
    const loader = vi.fn(() => Promise.resolve(CHILDREN));
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.loader.set(loader);
    fixture.componentInstance.expanded.set(['remote']);
    await settle();

    expect(loader).toHaveBeenCalledTimes(1);
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
  });

  it('shows an error row with a retry when the loader fails, and loads again from it', async () => {
    let fail = true;
    const loader = vi.fn(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(CHILDREN)));
    mount(loader);

    toggle('Remote');
    await settle();

    expect(status()!.classList).toContain('wr-tree__status--error');
    expect(status()!.querySelector('.wr-tree__status-text')!.textContent.trim()).toBe('Could not load');
    const retry = status()!.querySelector<HTMLButtonElement>('button.wr-tree__retry')!;
    expect(retry.textContent.trim()).toBe('Try again');
    expect(row('Remote').hasAttribute('aria-busy')).toBe(false);

    fail = false;
    retry.click();
    await settle();

    expect(loader).toHaveBeenCalledTimes(2);
    expect(status()).toBeNull();
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
  });

  it('retries from the keyboard: Enter on the error row', async () => {
    let fail = true;
    const loader = vi.fn(() => (fail ? Promise.reject(new Error('offline')) : Promise.resolve(CHILDREN)));
    mount(loader);
    toggle('Remote');
    await settle();

    const list = root().querySelector<HTMLElement>('.wr-tree__list')!;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }));
    await settle();
    expect(status()!.getAttribute('tabindex')).toBe('0');

    fail = false;
    list.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    await settle();

    expect(loader).toHaveBeenCalledTimes(2);
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
  });

  it('treats a loader that throws as a failed load', async () => {
    mount(() => {
      throw new Error('boom');
    });

    toggle('Remote');
    await settle();

    expect(status()!.classList).toContain('wr-tree__status--error');
  });

  it('accepts an Observable and takes its first value', async () => {
    const source = new Subject<readonly WrTreeNode[]>();
    mount(() => source);
    toggle('Remote');
    render();
    expect(status()).not.toBeNull();

    source.next(CHILDREN);
    await settle();

    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
    expect(source.observed).toBe(false);
  });

  it('accepts a plain array, and a synchronous Observable', async () => {
    mount(() => CHILDREN);
    toggle('Remote');
    await settle();
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
    fixture.destroy();

    mount(() => of(CHILDREN));
    toggle('Remote');
    await settle();
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Local']);
  });

  it('turns a branch that loaded nothing into a leaf', async () => {
    mount(() => Promise.resolve([]));

    toggle('Remote');
    await settle();

    expect(row('Remote').hasAttribute('aria-expanded')).toBe(false);
    expect(status()).toBeNull();
  });
});

describe('WrTree reload', () => {
  @Component({
    imports: [WrTree],
    template: `
      <wr-tree
        ariaLabel="Files"
        selectionMode="multi"
        [nodes]="nodes()"
        [(expanded)]="expanded"
        [(selected)]="selected"
        [loadChildren]="loader"
      />
    `,
  })
  class ReloadHost {
    readonly tree = viewChild.required(WrTree);
    readonly nodes = signal<readonly WrTreeNode[]>(NODES);
    readonly expanded = signal<readonly string[]>([]);
    readonly selected = signal<readonly string[]>([]);
    /** What the server holds, by parent id. */
    readonly server = new Map<string, readonly WrTreeNode[]>([
      ['remote', CHILDREN],
      ['r2', [{ id: 'deep', label: 'Deep' }]],
    ]);
    readonly calls: { id: string; signal: AbortSignal }[] = [];
    held: { resolve: (value: readonly WrTreeNode[]) => void }[] = [];
    hold = false;
    fail = false;

    readonly loader: WrTreeChildrenLoader = (node, { signal }) => {
      this.calls.push({ id: node.id, signal });
      if (this.fail) return Promise.reject(new Error('down'));
      if (!this.hold) return Promise.resolve(this.server.get(node.id) ?? []);
      const pending = deferred<readonly WrTreeNode[]>();
      this.held.push(pending);
      return pending.promise;
    };
  }

  let fixture: ComponentFixture<ReloadHost>;
  let host: ReloadHost;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const rows = (): HTMLElement[] => Array.from(root().querySelectorAll<HTMLElement>('.wr-tree__row'));
  const labels = (): string[] => rows().map(row => row.querySelector('.wr-tree__label')!.textContent.trim());
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const asked = (): string[] => host.calls.map(call => call.id);

  beforeEach(async () => {
    fixture = TestBed.createComponent(ReloadHost);
    host = fixture.componentInstance;
    host.expanded.set(['remote']);
    await settle();
  });

  afterEach(() => fixture.destroy());

  it('asks again for one node, keeps it open and keeps what comes back selected', async () => {
    host.selected.set(['r1']);
    await settle();
    host.server.set('remote', [...CHILDREN, { id: 'r3', label: 'Three' }]);

    host.tree().reload('remote');
    await settle();

    expect(asked()).toEqual(['remote', 'remote']);
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Three', 'Local']);
    expect(host.expanded()).toEqual(['remote']);
    expect(host.selected()).toEqual(['r1']);
    expect(rows()[1].getAttribute('aria-selected')).toBe('true');
  });

  it('asks for every loaded node, the open ones further down too', async () => {
    host.expanded.set(['remote', 'r2']);
    await settle();
    host.server.set('r2', [{ id: 'newer', label: 'Newer' }]);

    host.tree().reload();
    await settle();

    expect(asked()).toEqual(['remote', 'r2', 'remote', 'r2']);
    expect(labels()).toEqual(['Remote', 'One', 'Two', 'Newer', 'Local']);
  });

  it('drops a closed branch further down until it is opened again', async () => {
    host.expanded.set(['remote', 'r2']);
    await settle();
    host.expanded.set(['remote']);
    await settle();

    host.tree().reload('remote');
    await settle();
    expect(asked()).toEqual(['remote', 'r2', 'remote']);

    host.expanded.set(['remote', 'r2']);
    await settle();
    expect(asked()).toEqual(['remote', 'r2', 'remote', 'r2']);
  });

  it('aborts a load it replaces and ignores its late answer', async () => {
    host.hold = true;
    host.tree().reload('remote');
    host.tree().reload('remote');

    expect(host.calls[1].signal.aborted).toBe(true);
    expect(host.calls[2].signal.aborted).toBe(false);

    host.held[1].resolve([{ id: 'late', label: 'Fresh' }]);
    host.held[0].resolve([{ id: 'stale', label: 'Stale' }]);
    await settle();

    expect(labels()).toEqual(['Remote', 'Fresh', 'Local']);
  });

  it('shows the error row when the reload fails', async () => {
    host.fail = true;
    host.tree().reload('remote');
    await settle();

    expect(root().querySelector('.wr-tree__status')!.textContent).toContain('Could not load');
  });

  it('starts nothing for a node that loaded nothing or is gone', async () => {
    host.tree().reload('local');
    host.tree().reload('nobody');
    host.nodes.set([NODES[1]]);
    await settle();
    host.tree().reload('remote');
    host.tree().reload();
    await settle();

    expect(asked()).toEqual(['remote']);
  });

  it('leaves focus on the reloaded node when the focused child leaves', async () => {
    rows()[1].click();
    rows()[1].focus();
    await settle();

    host.tree().reload('remote');
    await settle();

    expect(document.activeElement).toBe(rows()[0]);
  });
});
