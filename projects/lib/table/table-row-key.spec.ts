/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrPopconfirm } from 'ngwr/popconfirm';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { wrSortRows } from './sort-rows';
import { WrTable } from './table';
import { WrTableCell } from './table-cell';
import type { WrTableColumns } from './types';

interface User {
  id: number;
  name: string;
  team: string;
}

const user = (id: number, team = 'a'): User => ({ id, name: `User ${id}`, team });

@Component({
  imports: [WrTable, WrTableCell, WrPopconfirm],
  template: `
    <wr-table
      [rowKey]="rowKey()"
      [columns]="columns"
      [items]="items()"
      [groupBy]="groupBy()"
      [virtualScroll]="virtual()"
      [rowHeight]="40"
      [viewportHeight]="200"
    >
      <ng-template wrTableCell="id" let-row="item">
        <button type="button" class="act" wrPopconfirm="Delete?" (confirmed)="removed.push(row)">{{ row.id }}</button>
        <input class="note" />
      </ng-template>
    </wr-table>
  `,
})
class Host {
  readonly columns: WrTableColumns<User> = { id: { title: 'Id' }, name: { title: 'Name', sortable: true } };
  readonly items = signal<readonly User[]>([user(1), user(2), user(3)]);
  readonly rowKey = signal<string | null>('id');
  readonly groupBy = signal<string | null>(null);
  readonly virtual = signal(false);
  readonly removed: User[] = [];
}

describe('WrTable rows under rowKey', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const create = async (): Promise<void> => {
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    await settle();
  };
  const buttons = (): HTMLButtonElement[] => [...root().querySelectorAll<HTMLButtonElement>('.act')];
  const button = (id: number): HTMLButtonElement => buttons().find(el => el.textContent.trim() === `${id}`)!;
  const notes = (): string[] => [...root().querySelectorAll<HTMLInputElement>('.note')].map(el => el.value);
  const write = (at: number, value: string): void => {
    root().querySelectorAll<HTMLInputElement>('.note')[at].value = value;
  };

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('keeps a row’s DOM and focus with its record when a row arrives on top', async () => {
    await create();
    const second = button(2);
    second.focus();
    write(1, 'of two');
    host.items.set([user(9), user(1), user(2), user(3)]);
    await settle();

    expect(button(2)).toBe(second);
    expect(document.activeElement).toBe(second);
    expect(notes()).toEqual(['', '', 'of two', '']);
    // The ids stay made of the place, and the row is still named by its own cell.
    const label = second.closest('td')!;
    expect(label.id).toMatch(/-r2-label$/);
  });

  it('confirms an open popconfirm for the record it was opened on', async () => {
    await create();
    button(2).click();
    await settle();
    host.items.set([user(9), user(1), user(2), user(3)]);
    await settle();

    document.querySelector<HTMLElement>('.wr-popconfirm__action--confirm')!.click();
    await settle();
    expect(host.removed.map(row => row.id)).toEqual([2]);
  });

  it('moves rows with a client-side sort, the focused one included', async () => {
    await create();
    const first = button(1);
    first.focus();
    write(0, 'of one');
    host.items.update(items => wrSortRows(items, [{ key: 'name', direction: 'desc' }]));
    await settle();

    expect(button(1)).toBe(first);
    expect(notes()).toEqual(['', '', 'of one']);
    expect(document.activeElement).toBe(first);
  });

  it('keeps rows in place without a rowKey', async () => {
    await create();
    host.rowKey.set(null);
    await settle();
    write(0, 'first place');
    host.items.set([user(9), user(1), user(2), user(3)]);
    await settle();

    expect(notes()).toEqual(['first place', '', '', '']);
  });

  it('draws every row when two share a key or have none', async () => {
    const warn = vi.spyOn(console, 'warn');
    await create();
    const twin = user(1);
    const nameless = { name: 'No id', team: 'a' } as User;
    host.items.set([user(1), twin, twin, nameless, nameless]);
    await settle();

    expect(buttons()).toHaveLength(5);
    // A key that reads like a place in the body.
    host.items.set([{ ...user(1), id: 'r2' } as unknown as User, nameless, nameless]);
    await settle();
    expect(buttons()).toHaveLength(3);
    expect(warn).not.toHaveBeenCalled();
    warn.mockRestore();
  });

  it('keeps a row’s DOM in a grouped table when a group arrives on top', async () => {
    await create();
    host.groupBy.set('team');
    await settle();
    const second = button(2);
    const header = root().querySelector('.wr-table__group-row')!;
    host.items.set([user(9, 'z'), user(1), user(2), user(3)]);
    await settle();

    expect(button(2)).toBe(second);
    expect(root().querySelectorAll('.wr-table__group-row')[1]).toBe(header);
    expect(buttons()).toHaveLength(4);
  });

  it('keeps a row’s DOM in a virtual table through a scroll and a new row', async () => {
    await create();
    host.items.set(Array.from({ length: 200 }, (_, i) => user(i + 1)));
    host.virtual.set(true);
    await settle();
    const scroll = root().querySelector<HTMLElement>('.wr-table__scroll')!;
    scroll.scrollTop = 80;
    vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback): number => {
      callback(0);
      return 1;
    });
    scroll.dispatchEvent(new Event('scroll'));
    vi.unstubAllGlobals();
    await settle();

    const fifth = button(5);
    host.items.update(items => [user(999), ...items]);
    await settle();
    expect(button(5)).toBe(fifth);
  });
});
