import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrTableFilter } from './table-filter';
import type { WrTableFilterItem } from './types';

@Component({
  imports: [WrTableFilter],
  template: `<wr-table-filter [items]="items" column="Name" />`,
})
class Host {
  readonly items: readonly WrTableFilterItem[] = [
    { value: 'a', title: 'Артём', selected: false },
    { value: 'b', title: 'Борис', selected: false },
  ];
}

describe('WrTableFilter search folds accents', () => {
  it('matches a title written with a mark by its plain spelling', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-table-filter__trigger')!.click();
    fixture.detectChanges();
    const search = document.querySelector<HTMLInputElement>('.wr-table-filter__search')!;
    search.value = 'Артем';
    search.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const titles = [...document.querySelectorAll('.wr-table-filter__item')].map(el => el.textContent.trim());
    expect(titles).toEqual(['Артём']);
    fixture.destroy();
  });
});
