import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { describe, expect, it } from 'vitest';

import { WrCommandPalette } from './command-palette';
import type { WrCommandItem } from './types';

@Component({
  imports: [WrCommandPalette],
  template: `<wr-command-palette [items]="items" [open]="true" [trigger]="null" />`,
})
class Host {
  readonly items: readonly WrCommandItem[] = [
    { id: 'a', label: 'Артём' },
    { id: 'b', label: 'Борис', keywords: ['Ёлка'] },
  ];
}

describe('WrCommandPalette filter folds accents', () => {
  const search = (text: string): string[] => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [ConfigurableFocusTrapFactory, provideWrI18n(), provideWrI18nStaticLoader({})],
    });
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('input')!;
    input.value = text;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
    return [...root.querySelectorAll('.wr-command-palette__option-label')].map(el => el.textContent.trim());
  };

  it('matches a label written with a mark by its plain spelling', () => {
    expect(search('Артем')).toEqual(['Артём']);
  });

  it('folds the keywords too', () => {
    expect(search('елка')).toEqual(['Борис']);
  });
});
