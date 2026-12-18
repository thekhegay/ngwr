import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrInView } from './in-view';

class StubObserver {
  static instances: StubObserver[] = [];
  readonly observed = new Set<Element>();
  readonly disconnect = vi.fn();
  constructor(
    private readonly callback: IntersectionObserverCallback,
    public readonly options?: IntersectionObserverInit
  ) {
    StubObserver.instances.push(this);
  }
  observe = (el: Element): void => void this.observed.add(el);
  unobserve = (el: Element): void => void this.observed.delete(el);
  fire(el: Element, isIntersecting: boolean, intersectionRatio = isIntersecting ? 1 : 0): void {
    this.callback(
      [{ target: el, isIntersecting, intersectionRatio } as IntersectionObserverEntry],
      this as unknown as IntersectionObserver
    );
  }
}

@Component({
  imports: [WrInView],
  template: `
    @if (show()) {
      <div class="a" (wrInView)="a.push($event)" [wrInViewThreshold]="0.5"></div>
      <div class="b" (wrInView)="b.push($event)" [wrInViewThreshold]="0.5" wrInViewOnce></div>
      <div class="c" (wrInView)="c.push($event)"></div>
    }
  `,
})
class Host {
  readonly show = signal(true);
  readonly a: boolean[] = [];
  readonly b: boolean[] = [];
  readonly c: boolean[] = [];
}

@Component({
  imports: [WrInView],
  template: `<div class="more" (wrInView)="seen.push($event)" [wrInViewKey]="rows()" [wrInViewThreshold]="0.25"></div>`,
})
class MoreHost {
  readonly rows = signal(10);
  readonly seen: boolean[] = [];
}

describe('WrInView', () => {
  const render = async (): Promise<ReturnType<typeof TestBed.createComponent<Host>>> => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    await fixture.whenStable();
    return fixture;
  };
  const el = (fixture: ReturnType<typeof TestBed.createComponent<Host>>, cls: string): Element =>
    (fixture.nativeElement as HTMLElement).querySelector(`.${cls}`)!;

  beforeEach(() => {
    StubObserver.instances = [];
    vi.stubGlobal('IntersectionObserver', StubObserver);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('shares one observer per threshold', async () => {
    await render();
    expect(StubObserver.instances.map(o => o.options?.threshold)).toEqual([0.5, 0]);
    expect(StubObserver.instances[0].observed.size).toBe(2);
  });

  it('emits on change only, never an initial false', async () => {
    const fixture = await render();
    const [half] = StubObserver.instances;
    half.fire(el(fixture, 'a'), false);
    half.fire(el(fixture, 'a'), true);
    half.fire(el(fixture, 'a'), true);
    half.fire(el(fixture, 'a'), false);
    expect(fixture.componentInstance.a).toEqual([true, false]);
  });

  it('counts as in view only once the threshold shows, not any sliver', async () => {
    const fixture = await render();
    const [half] = StubObserver.instances;
    half.fire(el(fixture, 'a'), true, 0.1);
    expect(fixture.componentInstance.a).toEqual([]);
    half.fire(el(fixture, 'a'), true, 0.5);
    expect(fixture.componentInstance.a).toEqual([true]);
    half.fire(el(fixture, 'a'), true, 0.4995);
    expect(fixture.componentInstance.a).toEqual([true, false]);
  });

  it('stops after the first entry with once', async () => {
    const fixture = await render();
    const [half] = StubObserver.instances;
    half.fire(el(fixture, 'b'), true);
    expect(fixture.componentInstance.b).toEqual([true]);
    expect(half.observed.has(el(fixture, 'b'))).toBe(false);
    expect(half.observed.has(el(fixture, 'a'))).toBe(true);
    half.fire(el(fixture, 'b'), false);
    expect(fixture.componentInstance.b).toEqual([true]);
  });

  it('disconnects a pool when its last element is destroyed', async () => {
    const fixture = await render();
    fixture.componentInstance.show.set(false);
    fixture.detectChanges();
    expect(StubObserver.instances.every(o => o.disconnect.mock.calls.length === 1)).toBe(true);
  });

  it('does nothing without IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    const fixture = await render();
    expect(fixture.componentInstance.a).toEqual([]);
    expect(StubObserver.instances).toHaveLength(0);
  });

  describe('wrInViewKey', () => {
    const setup = async (): Promise<{
      host: MoreHost;
      sentinel: Element;
      setRows: (rows: number) => Promise<void>;
    }> => {
      const fixture = TestBed.createComponent(MoreHost);
      fixture.detectChanges();
      await fixture.whenStable();
      return {
        host: fixture.componentInstance,
        sentinel: (fixture.nativeElement as HTMLElement).querySelector('.more')!,
        setRows: async rows => {
          fixture.componentInstance.rows.set(rows);
          fixture.detectChanges();
          await fixture.whenStable();
        },
      };
    };
    /** The observer watching the sentinel now: a host observed anew gets a fresh report from it. */
    const watching = (sentinel: Element): StubObserver => StubObserver.instances.find(o => o.observed.has(sentinel))!;

    it('emits true again when the key changes and the host still shows', async () => {
      const { host, sentinel, setRows } = await setup();
      watching(sentinel).fire(sentinel, true);
      expect(host.seen).toEqual([true]);

      await setRows(20);
      expect(StubObserver.instances).toHaveLength(2);
      watching(sentinel).fire(sentinel, true);
      expect(host.seen).toEqual([true, true]);

      // Only the report the key asked for repeats.
      watching(sentinel).fire(sentinel, true);
      expect(host.seen).toEqual([true, true]);
    });

    it('emits false when the new content pushed the host out', async () => {
      const { host, sentinel, setRows } = await setup();
      watching(sentinel).fire(sentinel, true);

      await setRows(20);
      watching(sentinel).fire(sentinel, false);
      expect(host.seen).toEqual([true, false]);
    });

    it('does nothing when the key changes with the host out of view', async () => {
      const { host, sentinel, setRows } = await setup();

      await setRows(20);
      expect(StubObserver.instances).toHaveLength(1);
      expect(host.seen).toEqual([]);

      watching(sentinel).fire(sentinel, true);
      watching(sentinel).fire(sentinel, false);
      await setRows(30);
      expect(StubObserver.instances).toHaveLength(1);
      expect(host.seen).toEqual([true, false]);
    });
  });
});
