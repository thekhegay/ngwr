import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrI18n, provideWrI18n, provideWrI18nBaseCatalogs } from 'ngwr/i18n';
import { wrEn } from 'ngwr/i18n/en';
import { wrRu } from 'ngwr/i18n/ru';
import { describe, expect, it } from 'vitest';

import { WrLocaleSwitch } from './locale-switch';

@Component({
  imports: [WrLocaleSwitch],
  template: `<wr-locale-switch [labels]="labels()" />`,
})
class Host {
  readonly labels = signal<Readonly<Record<string, string>>>({});
}

async function render(availableLocales: readonly string[] = ['ru', 'en']): Promise<ComponentFixture<Host>> {
  TestBed.configureTestingModule({
    providers: [
      provideWrI18n({ defaultLocale: 'ru', availableLocales, storageKey: null }),
      provideWrI18nBaseCatalogs({ en: wrEn, ru: wrRu }),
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

describe('WrLocaleSwitch', () => {
  it('lists the locales, each named in its own language, the active one picked', async () => {
    const fixture = await render();

    expect(labels(fixture)).toEqual(['Русский', 'English']);
    expect(pressed(fixture)).toEqual(['Русский']);
  });

  it('switches the locale on a press, and its own name follows', async () => {
    const fixture = await render();
    const strip = (): string | null | undefined =>
      root(fixture).querySelector('.wr-segmented')?.getAttribute('aria-label');

    expect(strip()).toBe('Язык');

    segments(fixture)[1].click();
    await fixture.whenStable();

    expect(TestBed.inject(WrI18n).locale()).toBe('en');
    expect(pressed(fixture)).toEqual(['English']);
    expect(strip()).toBe('Language');
  });

  it('lets `labels` replace a name and keeps the others', async () => {
    const fixture = await render();
    fixture.componentInstance.labels.set({ ru: 'RU' });
    await fixture.whenStable();

    expect(labels(fixture)).toEqual(['RU', 'English']);
  });

  it('shows the tag itself when the runtime has no name for it', async () => {
    const fixture = await render(['ru', 'not a tag']);

    expect(labels(fixture)).toEqual(['Русский', 'not a tag']);
  });
});
