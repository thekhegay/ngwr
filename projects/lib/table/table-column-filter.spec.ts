/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrDateRangePicker, type WrDateRange } from 'ngwr/date-picker';
import { provideWrIcons } from 'ngwr/icon';
import { WrTableHarness } from 'ngwr/table/testing';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrTable } from './table';
import { WrTableColumnFilter } from './table-column-filter';
import type { WrTableColumns, WrTableFilterChange, WrTableState } from './types';

@Component({
  imports: [WrTable, WrTableColumnFilter, WrDateRangePicker],
  template: `
    <wr-table [columns]="columns" [items]="rows" [(state)]="state" (filterChange)="changes.push($event)">
      <ng-template wrTableColumnFilter="name" let-value let-apply="apply" let-reset="reset">
        <input class="needle" aria-label="Contains" [value]="value ?? ''" (input)="apply($event.target.value)" />
        <button type="button" class="own-reset" (click)="reset()">Own reset</button>
      </ng-template>
      <ng-template wrTableColumnFilter="joined" let-value="value" let-apply="apply">
        <wr-date-range-picker [value]="range(value)" (valueChange)="apply($event)" />
      </ng-template>
    </wr-table>
  `,
})
class Host {
  readonly columns: WrTableColumns = {
    name: { title: 'Name', sortable: true, filterItems: [{ title: 'Ada', value: 'Ada' }] },
    joined: { title: 'Joined' },
    role: { title: 'Role' },
  };
  readonly rows = [{ name: 'Ada', joined: '2026-03-04', role: 'Admin' }];
  readonly state = signal<Partial<WrTableState> | null>(null);
  readonly changes: WrTableFilterChange[] = [];

  range(value: unknown): WrDateRange | null {
    return value as WrDateRange | null;
  }
}

describe('<wr-table> column filter of your own', () => {
  let fixture: ComponentFixture<Host>;

  const settle = async (): Promise<void> => {
    await fixture.whenStable();
    await new Promise(resolve => setTimeout(resolve));
    await fixture.whenStable();
  };
  const triggers = (): HTMLButtonElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.wr-table-filter__trigger'));
  const panel = (): HTMLElement | null => document.querySelector('.wr-popover-overlay .wr-table-filter__panel');
  const needle = (): HTMLInputElement => panel()!.querySelector('.needle')!;
  const open = async (index = 0): Promise<void> => {
    triggers()[index].click();
    await settle();
  };
  const type = async (text: string): Promise<void> => {
    needle().value = text;
    needle().dispatchEvent(new Event('input'));
    await settle();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({ providers: [provideWrIcons([])] });
    fixture = TestBed.createComponent(Host);
    await settle();
  });

  it('draws the template in place of the checkbox list, in the funnel panel', async () => {
    expect(triggers()).toHaveLength(2);
    expect(triggers()[0].getAttribute('aria-label')).toBe('Filter Name');
    expect(triggers()[0].getAttribute('aria-haspopup')).toBe('dialog');

    await open();

    expect(needle()).not.toBeNull();
    expect(document.querySelector('.wr-table-filter__search')).toBeNull();
    expect(panel()!.closest('[role="dialog"]')!.getAttribute('aria-label')).toBe('Filter Name');
    expect(panel()!.querySelector('.wr-table-filter__reset')).toBeNull();
  });

  it('hands the value to filterChange and state, and marks the trigger', async () => {
    await open();
    const field = needle();
    await type('ad');
    await type('ada');

    expect(needle()).toBe(field);
    expect(fixture.componentInstance.changes.at(-1)).toEqual({ key: 'name', items: [], value: 'ada' });
    expect(fixture.componentInstance.state()).toMatchObject({ filters: {}, filterValues: { name: 'ada' } });
    expect(triggers()[0].getAttribute('aria-label')).toBe('Filter Name, 1');
    expect(triggers()[0].querySelector('.wr-table-filter__count')!.textContent).toBe('1');
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('tbody tr')).toHaveLength(1);
  });

  it('clears on the panel button, on reset() and on an empty value', async () => {
    await open();
    for (const clear of ['.wr-table-filter__reset', '.own-reset', null]) {
      await type('ada');
      if (clear) {
        panel()!.querySelector<HTMLButtonElement>(clear)!.click();
        await settle();
      } else {
        await type('');
      }
      expect(fixture.componentInstance.changes.at(-1)).toEqual({ key: 'name', items: [], value: null });
      expect(fixture.componentInstance.state()).toMatchObject({ filterValues: {} });
      expect(needle().value).toBe('');
      expect(triggers()[0].querySelector('.wr-table-filter__count')).toBeNull();
    }
    const count = fixture.componentInstance.changes.length;
    panel()!.querySelector<HTMLButtonElement>('.own-reset')!.click();
    await settle();
    expect(fixture.componentInstance.changes).toHaveLength(count);
  });

  it('restores a saved value without telling the host', async () => {
    const saved = JSON.parse(JSON.stringify({ filterValues: { name: 'ada' } })) as Partial<WrTableState>;
    fixture.componentInstance.state.set(saved);
    await settle();

    expect(triggers()[0].getAttribute('aria-label')).toBe('Filter Name, 1');
    expect(fixture.componentInstance.changes).toHaveLength(0);
    await open();
    expect(needle().value).toBe('ada');

    fixture.componentInstance.state.set({ page: 1 });
    await settle();
    expect(needle().value).toBe('ada');

    fixture.componentInstance.state.set({ filterValues: {} });
    await settle();
    expect(needle().value).toBe('');
  });

  it('closes on Escape and hands focus back to the funnel', async () => {
    await open();
    needle().focus();
    needle().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    await settle();

    expect(panel()).toBeNull();
    expect(document.activeElement).toBe(triggers()[0]);
  });

  it('stays open while a range is picked in a calendar of its own', async () => {
    await open(1);
    panel()!.querySelector<HTMLButtonElement>('.wr-date-picker__trigger')!.click();
    await settle();

    const days = (): HTMLButtonElement[] =>
      Array.from(document.querySelectorAll('.wr-date-picker-overlay .wr-calendar__day:not([disabled])'));
    days()[9].focus();
    days()[9].click();
    await settle();
    expect(panel()).not.toBeNull();

    days()[12].click();
    await settle();

    expect(panel()).not.toBeNull();
    expect(fixture.componentInstance.state()?.filterValues?.['joined']).toEqual([expect.any(Date), expect.any(Date)]);
    expect(triggers()[1].querySelector('.wr-table-filter__count')).not.toBeNull();
  });

  it('is opened and read by the harness', async () => {
    const table = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrTableHarness);
    const [name, , role] = await table.getHeaderCells();

    expect(await name.isFilterable()).toBe(true);
    expect(await name.isFilterActive()).toBe(false);
    expect(await role.isFilterActive()).toBe(false);
    await name.openFilter();
    await settle();
    await type('ada');
    expect(await name.isFilterActive()).toBe(true);
  });
});
