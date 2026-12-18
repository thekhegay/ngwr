/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import {
  ElementRef,
  EnvironmentInjector,
  PLATFORM_ID,
  type Signal,
  createEnvironmentInjector,
  runInInjectionContext,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { type WrElementSize, wrElementSize } from './element-size';

class StubObserver {
  static instances: StubObserver[] = [];
  readonly observed: Element[] = [];
  disconnected = false;
  constructor(private readonly callback: ResizeObserverCallback) {
    StubObserver.instances.push(this);
  }
  observe = (el: Element): void => void this.observed.push(el);
  unobserve = (): void => undefined;
  disconnect = (): void => {
    this.disconnected = true;
  };
  /** Report a content box, as the browser does after layout. Nothing arrives once disconnected. */
  resize(width: number, height: number): void {
    if (this.disconnected) return;
    this.callback([{ target: this.observed[0], contentRect: { width, height } } as ResizeObserverEntry], this);
  }
}

describe('wrElementSize', () => {
  let el: HTMLElement;
  let owner: EnvironmentInjector;

  const follow = (target: ElementRef<Element> | Element = el): Signal<WrElementSize> => {
    owner = createEnvironmentInjector([], TestBed.inject(EnvironmentInjector));
    return runInInjectionContext(owner, () => wrElementSize(target));
  };

  beforeEach(() => {
    StubObserver.instances = [];
    vi.stubGlobal('ResizeObserver', StubObserver);
    el = document.createElement('div');
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    TestBed.resetTestingModule();
  });

  it('is zero until the observer reports, then follows every resize', () => {
    const size = follow();
    const [observer] = StubObserver.instances;
    expect(observer.observed).toEqual([el]);
    expect(size()).toEqual({ width: 0, height: 0 });

    observer.resize(320, 48);
    expect(size()).toEqual({ width: 320, height: 48 });

    observer.resize(280.5, 64);
    expect(size()).toEqual({ width: 280.5, height: 64 });
  });

  it('keeps the same value when a report repeats the size', () => {
    const size = follow();
    StubObserver.instances[0].resize(320, 48);
    const first = size();

    StubObserver.instances[0].resize(320, 48);
    expect(size()).toBe(first);
  });

  it('takes an ElementRef too', () => {
    follow(new ElementRef(el));
    expect(StubObserver.instances[0].observed).toEqual([el]);
  });

  it('uses one observer per call and disconnects it with the injection context', () => {
    const size = follow();
    const [observer] = StubObserver.instances;
    expect(StubObserver.instances).toHaveLength(1);
    observer.resize(320, 48);

    owner.destroy();
    expect(observer.disconnected).toBe(true);
    observer.resize(100, 100);
    expect(size()).toEqual({ width: 320, height: 48 });
  });

  it('stays zero on the server without making an observer', () => {
    TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: 'server' }] });
    const size = follow();

    expect(size()).toEqual({ width: 0, height: 0 });
    expect(StubObserver.instances).toHaveLength(0);
  });

  it('stays zero where there is no ResizeObserver', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    expect(follow()()).toEqual({ width: 0, height: 0 });
  });

  it('needs an injection context', () => {
    expect(() => wrElementSize(el)).toThrow(/injection context/);
  });
});
