/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Location } from '@angular/common';
import { provideLocationMocks } from '@angular/common/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { NavigationStart, Router, provideRouter, withRouterConfig } from '@angular/router';

import { beforeEach, describe, expect, it } from 'vitest';

import { wrQueryParam } from './query-param';
import { wrQueryParams } from './query-params';

const settle = async (): Promise<void> => {
  await new Promise(resolve => setTimeout(resolve, 0));
  await TestBed.inject(ApplicationRef).whenStable();
};

describe('wrQueryParams', () => {
  let router: Router;
  let starts: number;

  const create = (): ReturnType<typeof filters> => TestBed.runInInjectionContext(filters);

  // eslint-disable-next-line @typescript-eslint/explicit-function-return-type -- the type is the one under test
  const filters = () =>
    wrQueryParams(
      {
        q: {},
        status: { oneOf: ['all', 'open', 'done'], default: 'all' },
        page: { integer: true, min: 1 },
        tags: { default: [] as string[], parse: raw => raw.split(','), serialize: (tags: string[]) => tags.join(',') },
      },
      { resets: ['page'] }
    );

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([{ path: 'page', children: [] }], withRouterConfig({ resolveNavigationPromiseOnError: true })),
        provideLocationMocks(),
      ],
    });
    router = TestBed.inject(Router);
    TestBed.inject(Location);
    router.setUpLocationChangeListener();
    starts = 0;
    router.events.subscribe(event => {
      if (event instanceof NavigationStart) starts++;
    });
  });

  it('needs an injection context', () => {
    expect(() => wrQueryParams({ q: {} })).toThrow(/injection context/);
  });

  it('reads every key off the address, the defaults for the absent ones', async () => {
    await router.navigateByUrl('/page?status=open&page=3&tags=a,b');
    const f = create();
    expect(f()).toEqual({ q: '', status: 'open', page: 3, tags: ['a', 'b'] });

    await router.navigateByUrl('/page');
    expect(f()).toEqual({ q: '', status: 'all', page: 1, tags: [] });
  });

  it('writes a patch in one navigation, and keeps foreign parameters and the fragment', async () => {
    await router.navigateByUrl('/page?utm=x&q=old#top');
    const f = create();
    const before = starts;

    f.patch({ q: 'new', status: 'done' });
    expect(f().q).toBe('new');
    await settle();

    expect(starts).toBe(before + 1);
    expect(router.url).toBe('/page?utm=x&q=new&status=done#top');
  });

  it('sets the reset keys back to the default when another key changes', async () => {
    await router.navigateByUrl('/page?page=4&status=open');
    const f = create();

    f.patch({ status: 'done' });
    await settle();
    expect(router.url).toBe('/page?status=done');
    expect(f().page).toBe(1);
  });

  it('leaves a reset key alone when the patch names it, or changes nothing', async () => {
    await router.navigateByUrl('/page?page=4&status=open');
    const f = create();

    f.patch({ status: 'open' });
    await settle();
    expect(router.url).toBe('/page?page=4&status=open');

    f.patch({ status: 'done', page: 2 });
    await settle();
    expect(router.url).toBe('/page?page=2&status=done');

    f.patch({ page: 5 });
    await settle();
    expect(router.url).toBe('/page?page=5&status=done');
  });

  it('follows Back and the address, and shares the address with a lone wrQueryParam', async () => {
    await router.navigateByUrl('/page');
    const f = create();
    const q = TestBed.runInInjectionContext(() => wrQueryParam('q'));

    f.patch({ q: 'a' });
    await settle();
    expect(q()).toBe('a');

    await router.navigateByUrl('/page?q=b&page=2');
    expect(f().q).toBe('b');
    expect(f().page).toBe(2);
  });

  it('replaceUrl applies to every key', async () => {
    await router.navigateByUrl('/page');
    const f = TestBed.runInInjectionContext(() =>
      wrQueryParams({ q: {}, page: { integer: true, min: 1 } }, { replaceUrl: true })
    );
    const location = TestBed.inject(Location);
    const length = (): number => (location as unknown as { _history: unknown[] })._history.length;
    const before = length();

    f.patch({ q: 'a', page: 2 });
    await settle();
    expect(router.url).toBe('/page?q=a&page=2');
    expect(length()).toBe(before);
  });
});
