/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

import { WrTable } from './table';
import type { WrTableColumns } from './types';

const COLUMNS: WrTableColumns = { name: { title: 'Name' } };

@Component({
  imports: [WrTable],
  template: `<wr-table [columns]="columns" [items]="items()" loading loadingMode="overlay" />`,
})
class Host {
  protected readonly columns = COLUMNS;
  readonly items = signal<readonly Record<string, unknown>[]>([]);
}

describe('WrTable first load', () => {
  let fixture: ComponentFixture<Host>;

  const all = (selector: string): HTMLElement[] => [
    ...(fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>(selector),
  ];

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('stands the spinner in a body row, clear of the header', () => {
    expect(all('.wr-table__loading')).toHaveLength(1);
    expect(all('tbody .wr-table__loading-room .wr-table__loading--room wr-spinner')).toHaveLength(1);
  });

  it('lays the veil over the table once there are rows', () => {
    fixture.componentInstance.items.set([{ name: 'Ada' }]);
    fixture.detectChanges();

    expect(all('.wr-table__loading')).toHaveLength(1);
    expect(all('.wr-table__loading-room, .wr-table__loading--room')).toHaveLength(0);
  });

  it(
    'veils nothing in the body row',
    () => {
      const css = compileSass(`@use 'table/styles';`);

      const declared = matchedDeclarations(css, all('.wr-table__loading--room')[0]);

      expect(declared.get('position')).toBe('sticky');
      expect(declared.get('background')).toBe('transparent');
    },
    COMPILE_TIMEOUT
  );
});
