import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrPagination } from './pagination';

@Component({
  imports: [WrPagination],
  template: `
    <wr-pagination
      showSizeChanger
      showJumper
      showTotal
      [controlled]="controlled()"
      [total]="120"
      [page]="page()"
      [pageSize]="pageSize()"
      (pageChange)="pageChanges.push($event)"
      (pageSizeChange)="sizeChanges.push($event)"
      (pageRequest)="pageRequests.push($event)"
      (pageSizeRequest)="sizeRequests.push($event)"
    />
  `,
})
class Host {
  readonly controlled = signal(true);
  readonly page = signal(3);
  readonly pageSize = signal(10);
  readonly pageChanges: number[] = [];
  readonly sizeChanges: number[] = [];
  readonly pageRequests: number[] = [];
  readonly sizeRequests: number[] = [];
}

@Component({
  imports: [WrPagination],
  template: `
    <wr-pagination
      [controlled]="controlled()"
      [total]="total()"
      [page]="page()"
      [pageSize]="10"
      (pageChange)="pageChanges.push($event)"
      (pageRequest)="pageRequests.push($event)"
    />
  `,
})
class ShrinkHost {
  readonly controlled = signal(true);
  readonly total = signal(100);
  readonly page = signal(5);
  readonly pageChanges: number[] = [];
  readonly pageRequests: number[] = [];
}

/**
 * A controlled pager asks and never writes. A server-paged list binds `page`
 * one way, so a click has to come out as `pageRequest` and leave the strip on
 * the page the server last answered for: a failed request must not leave the
 * pager on a page the list never showed.
 */
describe('WrPagination controlled', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const host = (): Host => fixture.componentInstance;
  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const current = (): string | undefined =>
    root().querySelector('.wr-pagination__page[aria-current="page"]')?.textContent?.trim();
  const total = (): string => root().querySelector('.wr-pagination__total')!.textContent.trim();
  const sizeLabel = (): string => root().querySelector('.wr-select__value')!.textContent.trim();
  const cell = (label: string): HTMLElement =>
    [...root().querySelectorAll<HTMLElement>('.wr-pagination__page')].find(b => b.textContent.trim() === label)!;
  const arrows = (): HTMLElement[] => [...root().querySelectorAll<HTMLElement>('.wr-pagination__nav-btn')];
  const click = (el: HTMLElement): void => {
    el.click();
    fixture.detectChanges();
  };
  const jump = (text: string): void => {
    const field = root().querySelector<HTMLInputElement>('.wr-pagination__jump')!;
    field.value = text;
    field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));
    fixture.detectChanges();
  };
  // The panel is a CDK overlay, so its options land outside the fixture.
  const chooseSize = (label: string): void => {
    click(root().querySelector<HTMLElement>('.wr-select__trigger')!);
    click([...document.querySelectorAll<HTMLElement>('[role="option"]')].find(o => o.textContent.trim() === label)!);
  };

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('asks for a clicked page and stays on the bound one', () => {
    click(cell('5'));

    expect(host().pageRequests).toEqual([5]);
    expect(host().pageChanges).toEqual([]);
    expect(current()).toBe('3');
    expect(total()).toBe('21–30 of 120');
  });

  it('asks from the arrows, each relative to the bound page', () => {
    const [prev, next] = arrows();
    click(next);
    click(next);
    click(prev);

    expect(host().pageRequests).toEqual([4, 4, 2]);
    expect(current()).toBe('3');
  });

  it('asks from the keyboard on a page cell', () => {
    cell('2').dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true }));
    fixture.detectChanges();

    expect(host().pageRequests).toEqual([2]);
    expect(current()).toBe('3');
  });

  it('asks from the jumper, clamped as a write would be', () => {
    jump('8');
    jump('99');

    expect(host().pageRequests).toEqual([8, 12]);
    expect(host().pageChanges).toEqual([]);
    expect(current()).toBe('3');
  });

  it('moves once the app writes the page', () => {
    click(cell('5'));
    host().page.set(5);
    fixture.detectChanges();

    expect(current()).toBe('5');
    expect(total()).toBe('41–50 of 120');
    expect(host().pageRequests).toEqual([5]);
  });

  it('asks for a page size and keeps the changer on the bound one', () => {
    chooseSize('20 / page');

    expect(host().sizeRequests).toEqual([20]);
    expect(host().sizeChanges).toEqual([]);
    expect(host().pageRequests).toEqual([]);
    expect(sizeLabel()).toBe('10 / page');
    expect(total()).toBe('21–30 of 120');

    host().pageSize.set(20);
    fixture.detectChanges();
    expect(sizeLabel()).toBe('20 / page');
    expect(total()).toBe('41–60 of 120');
  });

  it('writes the models and asks for nothing when not controlled', () => {
    host().controlled.set(false);
    fixture.detectChanges();

    click(cell('5'));
    expect(current()).toBe('5');
    chooseSize('20 / page');
    expect(sizeLabel()).toBe('20 / page');
    jump('2');

    expect(host().pageChanges).toEqual([5, 2]);
    expect(host().sizeChanges).toEqual([20]);
    expect(host().pageRequests).toEqual([]);
    expect(host().sizeRequests).toEqual([]);
  });
});

describe('WrPagination controlled clamp', () => {
  const mount = (): ReturnType<typeof TestBed.createComponent<ShrinkHost>> => {
    TestBed.resetTestingModule();
    const f = TestBed.createComponent(ShrinkHost);
    f.detectChanges();
    return f;
  };

  it('asks for the nearest valid page when the total shrinks and keeps the page', () => {
    const f = mount();
    const host = f.componentInstance;
    host.total.set(20);
    f.detectChanges();

    expect(host.pageRequests).toEqual([2]);
    expect(host.pageChanges).toEqual([]);
    expect(host.page()).toBe(5);
  });

  it('asks again only when something changes, never in a loop', () => {
    const f = mount();
    const host = f.componentInstance;
    host.total.set(20);
    f.detectChanges();
    f.detectChanges();
    f.detectChanges();

    expect(host.pageRequests).toEqual([2]);

    host.page.set(2);
    f.detectChanges();
    expect(host.pageRequests).toEqual([2]);
  });

  it('repairs the page itself once it is no longer controlled', () => {
    const f = mount();
    const host = f.componentInstance;
    host.total.set(20);
    f.detectChanges();
    host.controlled.set(false);
    f.detectChanges();

    expect(host.pageRequests).toEqual([2]);
    expect(host.pageChanges).toEqual([2]);
    const current = (f.nativeElement as HTMLElement).querySelector('[aria-current="page"]');
    expect(current?.textContent?.trim()).toBe('2');
  });

  it('asks for nothing while the total is 0 and the page is valid', () => {
    const f = mount();
    const host = f.componentInstance;
    host.page.set(1);
    host.total.set(0);
    f.detectChanges();

    expect(host.pageRequests).toEqual([]);
  });
});
