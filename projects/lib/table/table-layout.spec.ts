import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { compileSass, matchedDeclarations } from '../spec-sass';

import { WrTable } from './table';
import { WrTableExpand } from './table-expand';
import type { WrTableColumns, WrTableLayout } from './types';

interface Row {
  id: number;
  name: string;
  note: string;
}

@Component({
  imports: [WrTable],
  template: `<wr-table rowKey="id" [columns]="columns" [items]="items" [layout]="layout()" />`,
})
class Host {
  readonly layout = signal<WrTableLayout>('auto');
  readonly columns: WrTableColumns<Row> = {
    id: { title: 'Id', width: 80 },
    name: { title: 'Name', width: 200, truncate: 'tooltip', resizable: true },
    note: { title: 'Note' },
  };
  readonly items: readonly Row[] = [{ id: 1, name: 'One', note: 'A note long enough to wrap' }];
}

describe('WrTable layout', () => {
  let fixture: ComponentFixture<Host>;
  let width: PropertyDescriptor | undefined;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const table = (): HTMLElement => root().querySelector<HTMLElement>('table')!;
  const cols = (): string[] => [...root().querySelectorAll<HTMLElement>('col')].map(c => c.style.width);
  const cell = (label: string): HTMLElement =>
    root().querySelector<HTMLElement>(`tbody .wr-table__td[data-label="${label}"]`)!;
  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  };
  const drag = async (from: number, to: number): Promise<void> => {
    const handle = root().querySelector<HTMLElement>('.wr-table__resize-handle')!;
    handle.setPointerCapture = () => undefined;
    handle.releasePointerCapture = () => undefined;
    handle.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true, clientX: from }));
    handle.dispatchEvent(new MouseEvent('pointermove', { bubbles: true, clientX: to }));
    handle.dispatchEvent(new MouseEvent('pointerup', { bubbles: true, clientX: to }));
    await settle();
  };

  beforeEach(async () => {
    // jsdom lays nothing out: hand the header cells a width to freeze.
    width = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', { configurable: true, get: () => 150 });
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    await settle();
  });

  afterEach(() => {
    fixture.destroy();
    if (width) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', width);
  });

  it('is auto by default, with neither fixed class', () => {
    expect(table().classList.contains('wr-table__table--layout-fixed')).toBe(false);
    expect(table().classList.contains('wr-table__table--fixed')).toBe(false);
  });

  it('wears the wrapping fixed class under layout="fixed", never the clipping one', async () => {
    fixture.componentInstance.layout.set('fixed');
    await settle();
    expect(table().classList.contains('wr-table__table--layout-fixed')).toBe(true);
    expect(table().classList.contains('wr-table__table--fixed')).toBe(false);
  });

  it('takes the column widths from the column definitions', async () => {
    fixture.componentInstance.layout.set('fixed');
    await settle();
    expect(cols()).toEqual(['80px', '200px', '']);
  });

  it('floors the table at its declared widths plus room for the column without one', async () => {
    const floor = (): string => table().style.getPropertyValue('--wr-table-fixed-min-width');
    expect(floor()).toBe('');

    fixture.componentInstance.layout.set('fixed');
    await settle();
    expect(floor()).toBe('calc(280px + 1 * 8rem)');

    // Every column has a width once one is dragged: nothing is left to crush.
    await drag(100, 160);
    expect(floor()).toBe('');
  });

  it('cuts only the column that asks for it', async () => {
    fixture.componentInstance.layout.set('fixed');
    await settle();
    expect(cell('Name').classList.contains('wr-table__td--truncate')).toBe(true);
    expect(cell('Name').style.maxWidth).toBe('200px');
    expect(cell('Note').classList.contains('wr-table__td--truncate')).toBe(false);
    expect(cell('Id').classList.contains('wr-table__td--truncate')).toBe(false);
  });

  it('resizes a column and keeps the cells wrapping', async () => {
    fixture.componentInstance.layout.set('fixed');
    await settle();
    await drag(100, 160);
    // Every column freezes at its rendered width, the stubbed 150, and the dragged one moves by 60.
    expect(cols()).toEqual(['150px', '210px', '150px']);
    expect(table().classList.contains('wr-table__table--layout-fixed')).toBe(true);
    expect(table().classList.contains('wr-table__table--fixed')).toBe(false);
  });

  it('still clips every cell once an auto table is resized', async () => {
    await drag(100, 160);
    expect(cols()).toEqual(['150px', '210px', '150px']);
    expect(table().classList.contains('wr-table__table--fixed')).toBe(true);
    expect(table().classList.contains('wr-table__table--layout-fixed')).toBe(false);
  });
});

describe('the table layout stylesheet', () => {
  const css = compileSass(`@use 'table/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');
  const declarations = (selector: string): string => {
    const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return [...css.matchAll(new RegExp(`(?:^|\\n)\\s*([^{}]*${escaped}[^{}]*)\\{([^}]*)\\}`, 'g'))]
      .filter(([, list]) => list.split(',').some(part => part.trim() === selector))
      .map(([, , body]) => body)
      .join('\n');
  };

  it('fixes the layout and lets header and body text wrap', () => {
    expect(declarations('.wr-table__table--layout-fixed')).toMatch(/table-layout: fixed/);
    const td = declarations('.wr-table__table--layout-fixed .wr-table__td');
    expect(td).toMatch(/overflow-wrap: anywhere/);
    expect(td).not.toMatch(/white-space|text-overflow|overflow: hidden/);
    expect(declarations('.wr-table__table--layout-fixed .wr-table__th')).toMatch(/white-space: normal/);
  });

  it('reads the floor the component writes, and drops it for the cards', () => {
    expect(declarations('.wr-table__table--layout-fixed')).toMatch(/min-width: var\(--wr-table-fixed-min-width, 0\)/);
    expect(declarations('.wr-table--responsive .wr-table__table')).toMatch(/min-width: 0/);
  });

  it('lets a header title shrink below its longest word under a fixed layout only', () => {
    const fixed = declarations('.wr-table__table--layout-fixed .wr-table__title');
    expect(fixed).toMatch(/flex: 0 1 auto/);
    expect(fixed).toMatch(/min-width: 0/);
    expect(declarations('.wr-table__title')).not.toMatch(/min-width/);
  });

  it('keeps a header on one line unless its hook says otherwise', () => {
    expect(declarations('.wr-table')).toMatch(/--wr-table-head-white-space: nowrap/);
    expect(declarations('.wr-table__th')).toMatch(/white-space: var\(--wr-table-head-white-space\)/);
    // A title that could not shrink would spill into the next column once the header wraps.
    expect(declarations('.wr-table__title')).toMatch(/flex: 0 1 auto/);
  });

  it('keeps the one-line cut on a truncated cell', () => {
    const body = declarations('.wr-table__td--truncate');
    expect(body).toMatch(/overflow: hidden/);
    expect(body).toMatch(/white-space: nowrap/);
  });
});

describe('a WrTable in an expanded row of one that clips its cells', () => {
  @Component({
    imports: [WrTable, WrTableExpand],
    template: `
      <wr-table rowKey="id" [columns]="outer" [items]="items" [expanded]="[1]">
        <ng-template wrTableExpand>
          <wr-table class="inner" rowKey="id" [columns]="inner" [items]="items" />
        </ng-template>
      </wr-table>
    `,
  })
  class NestedHost {
    readonly outer: WrTableColumns<Row> = { name: { title: 'Name' } };
    readonly inner: WrTableColumns<Row> = { note: { title: 'Note' } };
    readonly items: readonly Row[] = [{ id: 1, name: 'One', note: 'A note long enough to wrap' }];
  }

  it('leaves the inner cells to wrap', async () => {
    const css = compileSass(`@use 'table/styles';`);
    const fixture = TestBed.createComponent(NestedHost);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const styles = (selector: string): Map<string, string> => matchedDeclarations(css, root.querySelector(selector)!);
    // As a resized column marks it.
    root.querySelector('.wr-table__table')!.classList.add('wr-table__table--fixed');

    expect(styles('.wr-table__td').get('text-overflow')).toBe('ellipsis');
    expect(styles('.wr-table__th:not(.wr-table__th--expand)').get('overflow')).toBe('hidden');
    expect(styles('.inner .wr-table__td').has('text-overflow')).toBe(false);
    expect(styles('.inner .wr-table__th').has('overflow')).toBe(false);
    fixture.destroy();
  });
});
