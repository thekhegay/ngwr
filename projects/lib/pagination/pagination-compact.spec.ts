/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrPaginationHarness } from 'ngwr/pagination/testing';
import { WrTable, type WrTableColumns } from 'ngwr/table';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrPagination } from './pagination';

@Component({
  imports: [WrPagination, WrTable],
  template: `
    <wr-pagination compact showTotal [total]="336" [pageSize]="25" [(page)]="page" />
    <wr-table paginationCompact [columns]="columns" [items]="rows" [pageSize]="2" />
  `,
})
class Host {
  readonly page = signal(1);
  readonly columns: WrTableColumns = { name: { title: 'Name' } };
  readonly rows = [{ name: 'a' }, { name: 'b' }, { name: 'c' }];
}

describe('<wr-pagination compact>', () => {
  let fixture: ComponentFixture<Host>;

  const pager = (at = 0): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelectorAll('wr-pagination')[at] as HTMLElement;
  const texts = (at = 0): string[] =>
    [...pager(at).querySelectorAll('.wr-pagination__total')].map(el => el.textContent.trim());

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('draws the range once and two named arrows, with no page cells', () => {
    expect(texts()).toEqual(['1–25 of 336']);
    expect([...pager().querySelectorAll('wr-btn')].map(el => el.getAttribute('aria-label'))).toEqual([
      'Previous page',
      'Next page',
    ]);
    expect(pager().querySelector('.wr-pagination__current')).toBeNull();
    expect(pager().classList).toContain('wr-pagination--compact');
    expect(pager().classList).not.toContain('wr-pagination--responsive');
  });

  it('steps through the pages, and stops at the last one', async () => {
    const harness = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrPaginationHarness);
    expect(await harness.isCompact()).toBe(true);
    expect(await harness.getPages()).toEqual([]);

    await harness.next();
    expect(fixture.componentInstance.page()).toBe(2);
    expect(texts()).toEqual(['26–50 of 336']);

    fixture.componentInstance.page.set(14);
    await fixture.whenStable();
    expect(texts()).toEqual(['326–336 of 336']);
    expect(await harness.isNextDisabled()).toBe(true);
  });

  it('is turned on for the pager of a table', () => {
    expect(texts(1)).toEqual(['1–2 of 3']);
    expect(pager(1).querySelector('.wr-pagination__page')).toBeNull();
  });
});
