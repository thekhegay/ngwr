import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { provideWr } from 'ngwr';
import { provideWrI18n, provideWrI18nBaseCatalogs, WrI18n } from 'ngwr/i18n';
import { wrEn } from 'ngwr/i18n/en';
import { wrRu } from 'ngwr/i18n/ru';
import { wrCreateMemoryStorage, withStorage } from 'ngwr/storage';
import { WrTheme, type WrThemeMode, withTheme } from 'ngwr/theme';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WrThemeSwitch } from './theme-switch';
import type { WrThemeSwitchVariant } from './types';

@Component({
  imports: [WrThemeSwitch],
  template: `<wr-theme-switch [variant]="variant()" [auto]="auto()" [lightLabel]="lightLabel()" />`,
})
class Host {
  readonly variant = signal<WrThemeSwitchVariant>('segmented');
  readonly auto = signal(false);
  readonly lightLabel = signal<string | null>(null);
}

/** `prefers-color-scheme`, as `WrPlatform` asks it: jsdom has no `matchMedia`. */
function systemPrefers(dark: boolean): void {
  vi.stubGlobal('matchMedia', (query: string) => ({
    media: query,
    matches: query.includes('prefers-color-scheme: dark') ? dark : false,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
    addListener: () => undefined,
    removeListener: () => undefined,
    dispatchEvent: () => false,
    onchange: null,
  }));
}

async function render(defaultMode: WrThemeMode, i18n = false): Promise<ComponentFixture<Host>> {
  TestBed.configureTestingModule({
    providers: [
      provideWr(withStorage({ engine: () => wrCreateMemoryStorage() }), withTheme({ defaultMode })),
      ...(i18n
        ? [
            provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', 'ru'], storageKey: null }),
            provideWrI18nBaseCatalogs({ en: wrEn, ru: wrRu }),
          ]
        : []),
    ],
  });
  const fixture = TestBed.createComponent(Host);
  await fixture.whenStable();
  return fixture;
}

const root = (fixture: ComponentFixture<Host>): HTMLElement => fixture.nativeElement as HTMLElement;

const segments = (fixture: ComponentFixture<Host>): HTMLButtonElement[] =>
  Array.from(root(fixture).querySelectorAll<HTMLButtonElement>('.wr-segmented__option'));

const labels = (fixture: ComponentFixture<Host>): string[] => segments(fixture).map(s => s.textContent.trim());

const pressed = (fixture: ComponentFixture<Host>): string[] =>
  segments(fixture)
    .filter(s => s.getAttribute('aria-pressed') === 'true')
    .map(s => s.textContent.trim());

const scheme = (): string => document.documentElement.style.colorScheme;

afterEach(() => {
  vi.unstubAllGlobals();
  document.documentElement.style.colorScheme = '';
});

describe('WrThemeSwitch', () => {
  it('draws light and dark, and marks the theme a stored `auto` resolves to', async () => {
    systemPrefers(true);
    const fixture = await render('auto');

    expect(labels(fixture)).toEqual(['Light', 'Dark']);
    expect(pressed(fixture)).toEqual(['Dark']);
    expect(root(fixture).querySelector('.wr-segmented')?.getAttribute('aria-label')).toBe('Theme');
  });

  it('marks light for `auto` on a light system', async () => {
    systemPrefers(false);
    const fixture = await render('auto');

    expect(pressed(fixture)).toEqual(['Light']);
  });

  it('sets the theme on a press', async () => {
    systemPrefers(false);
    const fixture = await render('auto');

    segments(fixture)[1].click();
    await fixture.whenStable();

    expect(TestBed.inject(WrTheme).mode()).toBe('dark');
    expect(scheme()).toBe('dark');
    expect(pressed(fixture)).toEqual(['Dark']);
  });

  it('adds the system segment with `auto`, and then shows the stored mode', async () => {
    systemPrefers(true);
    const fixture = await render('auto');
    fixture.componentInstance.auto.set(true);
    await fixture.whenStable();

    expect(labels(fixture)).toEqual(['Light', 'Dark', 'System']);
    expect(pressed(fixture)).toEqual(['System']);

    segments(fixture)[0].click();
    await fixture.whenStable();

    expect(TestBed.inject(WrTheme).mode()).toBe('light');
    expect(pressed(fixture)).toEqual(['Light']);
  });

  it('takes its texts from the catalog and follows a locale switch', async () => {
    systemPrefers(false);
    const fixture = await render('light', true);
    await fixture.whenStable();

    expect(labels(fixture)).toEqual(['Light', 'Dark']);

    TestBed.inject(WrI18n).use('ru');
    await fixture.whenStable();

    expect(labels(fixture)).toEqual(['Светлая', 'Тёмная']);
    expect(root(fixture).querySelector('.wr-segmented')?.getAttribute('aria-label')).toBe('Тема');
  });

  it('lets an input replace a text', async () => {
    systemPrefers(false);
    const fixture = await render('light');
    fixture.componentInstance.lightLabel.set('Day');
    await fixture.whenStable();

    expect(labels(fixture)).toEqual(['Day', 'Dark']);
  });

  describe('as a toggle', () => {
    const toggle = (fixture: ComponentFixture<Host>): HTMLButtonElement =>
      root(fixture).querySelector<HTMLButtonElement>('.wr-theme-switch__toggle')!;

    it('is one button named «Dark theme», pressed while the page is dark', async () => {
      systemPrefers(true);
      const fixture = await render('auto');
      fixture.componentInstance.variant.set('toggle');
      await fixture.whenStable();

      expect(root(fixture).querySelectorAll('button')).toHaveLength(1);
      expect(toggle(fixture).type).toBe('button');
      expect(toggle(fixture).getAttribute('aria-label')).toBe('Dark theme');
      expect(toggle(fixture).getAttribute('aria-pressed')).toBe('true');
      expect(root(fixture).querySelector('.wr-theme-switch')?.classList).toContain('wr-theme-switch--toggle');
    });

    it('flips the theme on each press', async () => {
      systemPrefers(true);
      const fixture = await render('auto');
      fixture.componentInstance.variant.set('toggle');
      await fixture.whenStable();

      toggle(fixture).click();
      await fixture.whenStable();
      expect(scheme()).toBe('light');
      expect(toggle(fixture).getAttribute('aria-pressed')).toBe('false');

      toggle(fixture).click();
      await fixture.whenStable();
      expect(scheme()).toBe('dark');
      expect(toggle(fixture).getAttribute('aria-pressed')).toBe('true');
    });

    it('keeps both icons in the DOM, since CSS picks one by the colour scheme', async () => {
      systemPrefers(false);
      const fixture = await render('light');
      fixture.componentInstance.variant.set('toggle');
      await fixture.whenStable();

      expect(toggle(fixture).querySelector('.wr-theme-switch__icon--moon')).not.toBeNull();
      expect(toggle(fixture).querySelector('.wr-theme-switch__icon--sun')).not.toBeNull();
    });
  });
});
