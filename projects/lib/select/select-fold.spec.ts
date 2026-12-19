import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrOption } from './option';
import { WrSelect } from './select';

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select mode="search" ariaLabel="Names">
      <wr-option value="a">Артём</wr-option>
      <wr-option value="b">Борис</wr-option>
    </wr-select>
  `,
})
class ProjectedHost {}

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="search" ariaLabel="Names" [options]="names" />`,
})
class DataHost {
  readonly names = ['Артём', 'Борис'];
}

describe('WrSelect search folds accents', () => {
  const type = (fixture: { nativeElement: unknown; detectChanges: () => void }, text: string): void => {
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
    field.click();
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  beforeEach(() => TestBed.resetTestingModule());
  afterEach(() => TestBed.resetTestingModule());

  it('finds a projected option written with a mark by its plain spelling', () => {
    const fixture = TestBed.createComponent(ProjectedHost);
    fixture.detectChanges();
    type(fixture, 'Артем');

    const hidden = [...(fixture.nativeElement as HTMLElement).ownerDocument.querySelectorAll('wr-option')].map(el =>
      el.classList.contains('wr-option--hidden')
    );
    expect(hidden).toEqual([false, true]);
  });

  it('finds a data option written with a mark by its plain spelling', () => {
    const fixture = TestBed.createComponent(DataHost);
    fixture.detectChanges();
    type(fixture, 'Артем');

    const hidden = [...document.querySelectorAll<HTMLElement>('.wr-select-panel .wr-option')].map(el =>
      el.classList.contains('wr-option--hidden')
    );
    expect(hidden).toEqual([false, true]);
  });
});
