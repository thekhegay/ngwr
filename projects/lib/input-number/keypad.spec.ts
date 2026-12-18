import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrInputNumber } from './input-number';

@Component({
  imports: [WrInputNumber],
  template: `<wr-input-number [decimals]="decimals()" [min]="min()" />`,
})
class Host {
  readonly decimals = signal<number | null>(null);
  readonly min = signal<number | undefined>(undefined);
}

describe('WrInputNumber keypad', () => {
  const mount = (decimals: number | null, min: number | undefined): string | null => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.decimals.set(decimals);
    fixture.componentInstance.min.set(min);
    fixture.detectChanges();
    return (fixture.nativeElement as HTMLElement).querySelector('input')?.getAttribute('inputmode') ?? null;
  };

  it('is numeric for whole non-negative numbers', () => {
    expect(mount(0, 0)).toBe('numeric');
    expect(mount(0, 5)).toBe('numeric');
  });

  it('stays decimal otherwise', () => {
    expect(mount(null, undefined)).toBe('decimal');
    expect(mount(0, undefined)).toBe('decimal');
    expect(mount(0, -1)).toBe('decimal');
    expect(mount(2, 0)).toBe('decimal');
  });
});
