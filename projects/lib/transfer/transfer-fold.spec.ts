import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrTransfer } from './transfer';
import type { WrTransferItem } from './types';

@Component({
  imports: [WrTransfer],
  template: `<wr-transfer [items]="items" [value]="[]" searchable />`,
})
class Host {
  readonly items: readonly WrTransferItem[] = [
    { value: 'a', label: 'Артём' },
    { value: 'b', label: 'Борис' },
  ];
}

describe('WrTransfer search folds accents', () => {
  it('matches a label written with a mark by its plain spelling', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;
    const input = root.querySelector<HTMLInputElement>('.wr-transfer__search input')!;
    input.value = 'Артем';
    input.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const rows = [...root.querySelectorAll('.wr-transfer__item .wr-checkbox__text')].map(el => el.textContent.trim());
    expect(rows).toEqual(['Артём']);
  });
});
