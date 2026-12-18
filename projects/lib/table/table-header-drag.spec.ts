import { CdkDrag, CdkDropList } from '@angular/cdk/drag-drop';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';

import { describe, expect, it } from 'vitest';

import { WrTable } from './table';
import type { WrTableColumns } from './types';

const COLUMNS: WrTableColumns = { name: { title: 'Name' }, role: { title: 'Role' } };

@Component({
  imports: [WrTable],
  template: `<wr-table [columns]="columns" [items]="[]" rowKey="id" [reorderable]="reorderable()" />`,
})
class Host {
  readonly reorderable = signal(false);
  readonly columns = COLUMNS;
}

describe('WrTable header drag', () => {
  const mount = (reorderable: boolean): ComponentFixture<Host> => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.reorderable.set(reorderable);
    fixture.detectChanges();
    return fixture;
  };

  it('attaches no drag directives to the header without reorderable', () => {
    const fixture = mount(false);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('th.wr-table__th').length).toBe(2);
    expect(el.querySelectorAll('thead .cdk-drag, thead .cdk-drop-list').length).toBe(0);
    expect(fixture.debugElement.queryAll(By.directive(CdkDrag)).length).toBe(0);
    expect(fixture.debugElement.queryAll(By.directive(CdkDropList)).length).toBe(0);
  });

  it('attaches them to the header with reorderable', () => {
    const fixture = mount(true);
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelectorAll('thead th.cdk-drag').length).toBe(2);
    expect(el.querySelectorAll('thead tr.cdk-drop-list').length).toBe(1);
  });

  it('adds them when reorderable turns on', () => {
    const fixture = mount(false);
    fixture.componentInstance.reorderable.set(true);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).querySelectorAll('thead th.cdk-drag').length).toBe(2);
  });
});
