import { TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { wrCreateMemoryStorage, withStorage } from 'ngwr/storage';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrDensity } from './density';
import type { WrDensityConfig } from './density-config';
import { withDensity } from './with-density';

/**
 * Density is a token multiplier published as an attribute on `<html>`, so the
 * assertions read the document rather than the service's signal: a `current()`
 * that says `touch` while the page is still rendering at `md` is the failure.
 */
describe('WrDensity', () => {
  let engine: ReturnType<typeof wrCreateMemoryStorage>;

  const setup = (config: Partial<WrDensityConfig> = {}): WrDensity => {
    TestBed.configureTestingModule({
      providers: [provideWr(withStorage({ engine: () => engine }), withDensity(config))],
    });
    const density = TestBed.inject(WrDensity);
    TestBed.tick();
    return density;
  };

  // `data-wr-density`, not `data-density` — it carries the library prefix so it
  // cannot collide with another design system's attribute on the same `<html>`.
  // It is public API that consumer stylesheets select on, so the name is load
  // bearing.
  const attr = (name = 'data-wr-density'): string | null => document.documentElement.getAttribute(name);

  beforeEach(() => {
    engine = wrCreateMemoryStorage();
    TestBed.resetTestingModule();
    document.documentElement.removeAttribute('data-wr-density');
  });

  afterEach(() => vi.unstubAllGlobals());

  /** A `matchMedia` that answers `(pointer: coarse)` and nothing else. */
  const stubPointer = (coarse: boolean): void => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: coarse && query === '(pointer: coarse)' }));
  };

  describe("defaultDensity: 'auto'", () => {
    it('is touch on a coarse pointer', () => {
      stubPointer(true);
      const density = setup({ defaultDensity: 'auto' });

      expect([density.current(), attr()]).toEqual(['touch', 'touch']);
    });

    it('is md on a fine pointer', () => {
      stubPointer(false);
      setup({ defaultDensity: 'auto' });

      expect(attr()).toBe('md');
    });

    it('is md where there is no matchMedia, as on a server', () => {
      vi.stubGlobal('matchMedia', undefined);
      setup({ defaultDensity: 'auto' });

      expect(attr()).toBe('md');
    });

    it('yields to a stored choice', () => {
      stubPointer(true);
      engine.setItem('wr-density', JSON.stringify({ v: 'sm' }));
      setup({ defaultDensity: 'auto' });

      expect(attr()).toBe('sm');
    });

    it('stores nothing, so the device is asked again next visit', () => {
      stubPointer(true);
      setup({ defaultDensity: 'auto' });

      expect(engine.length).toBe(0);
    });
  });

  it('publishes the default onto <html>', () => {
    const density = setup({ defaultDensity: 'md' });

    expect([density.current(), attr()]).toEqual(['md', 'md']);
  });

  it('mirrors a change to the attribute', () => {
    const density = setup({ defaultDensity: 'md' });
    density.set('touch');
    TestBed.tick();

    expect([density.current(), attr()]).toEqual(['touch', 'touch']);
  });

  it('ignores a value that is not a density', () => {
    const density = setup({ defaultDensity: 'md' });
    density.set('cosy' as never);
    TestBed.tick();

    // The guard is what keeps a bad value out of the signal's type, and out of
    // the attribute that stylesheets select on.
    expect([density.current(), attr()]).toEqual(['md', 'md']);
  });

  it('cycles through every step and wraps', () => {
    const density = setup({ defaultDensity: 'sm' });
    const seen: string[] = [density.current()];
    for (let i = 0; i < 4; i++) {
      density.cycle();
      TestBed.tick();
      seen.push(density.current());
    }

    expect(seen).toEqual(['sm', 'md', 'lg', 'touch', 'sm']);
  });

  it('persists the choice and restores it in a fresh injector', () => {
    setup({ defaultDensity: 'md' }).set('lg');
    TestBed.tick();

    TestBed.resetTestingModule();
    expect(setup({ defaultDensity: 'md' }).current()).toBe('lg');
  });

  it('stores nothing until the user chooses, so a changed default reaches a returning visitor', () => {
    setup({ defaultDensity: 'md' });
    expect(engine.length).toBe(0);

    TestBed.resetTestingModule();
    expect(setup({ defaultDensity: 'sm' }).current()).toBe('sm');
  });

  it('persists a cycle too', () => {
    setup({ defaultDensity: 'md' }).cycle();
    TestBed.tick();

    TestBed.resetTestingModule();
    expect(setup({ defaultDensity: 'sm' }).current()).toBe('lg');
  });

  it('ignores a persisted value that is not a density', () => {
    engine.setItem('wr-density', JSON.stringify({ v: 'roomy' }));

    expect(setup({ defaultDensity: 'sm' }).current()).toBe('sm');
  });

  it('writes nothing when persistence is switched off', () => {
    setup({ defaultDensity: 'md', storageKey: null }).set('touch');
    TestBed.tick();

    expect(engine.length).toBe(0);
    expect(attr()).toBe('touch');
  });

  it('honours a custom attribute name', () => {
    setup({ defaultDensity: 'lg', attribute: 'data-size' });

    expect(attr('data-size')).toBe('lg');
    expect(attr('data-wr-density')).toBeNull();
  });

  it('is booted by withDensity, with nothing injecting it', () => {
    // The service is tree-shakable, so without the feature's initializer nothing
    // creates it and `defaultDensity` never reaches the page. Nothing asks for
    // `WrDensity` here: the tick only builds the injector and flushes the root
    // effects.
    TestBed.configureTestingModule({
      providers: [provideWr(withStorage({ engine: () => engine }), withDensity({ defaultDensity: 'touch' }))],
    });
    TestBed.tick();

    expect(attr()).toBe('touch');
  });

  it('restores a stored choice at boot, with nothing injecting it', () => {
    engine.setItem('wr-density', JSON.stringify({ v: 'lg' }));
    TestBed.configureTestingModule({ providers: [provideWr(withStorage({ engine: () => engine }), withDensity())] });
    TestBed.tick();

    expect(attr()).toBe('lg');
  });

  it('stays unwritten without the feature until something injects it', () => {
    // The control for the two above: the same tick with only storage configured
    // leaves `<html>` alone, so it is the initializer that wrote the attribute.
    TestBed.configureTestingModule({ providers: [provideWr(withStorage({ engine: () => engine }))] });
    TestBed.tick();

    expect(attr()).toBeNull();
  });
});
