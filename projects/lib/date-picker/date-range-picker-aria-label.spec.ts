import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { WrDateRangePicker } from './date-range-picker';

@Component({
  imports: [WrDateRangePicker],
  template: `
    <wr-date-range-picker data-k="bound" [ariaLabel]="name()" />
    <wr-date-range-picker data-k="static" ariaLabel="Static" />
  `,
})
class Host {
  readonly name = signal<string | null>('Report period');
}

describe('WrDateRangePicker ariaLabel', () => {
  let fixture: ComponentFixture<Host>;

  const group = (key: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `wr-date-range-picker[data-k="${key}"] wr-input-group`
    )!;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('names the pair of fields as a group, bound or as a static attribute', () => {
    expect(group('bound').getAttribute('role')).toBe('group');
    expect(group('bound').getAttribute('aria-label')).toBe('Report period');
    expect(group('static').getAttribute('role')).toBe('group');
    expect(group('static').getAttribute('aria-label')).toBe('Static');
  });

  it('keeps the name of each field', () => {
    const names = [...group('bound').querySelectorAll('input')].map(input => input.getAttribute('aria-label'));

    expect(names).toEqual(['Range start', 'Range end']);
  });

  it('is no group without a name', async () => {
    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(group('bound').hasAttribute('role')).toBe(false);
    expect(group('bound').hasAttribute('aria-label')).toBe(false);
  });
});
