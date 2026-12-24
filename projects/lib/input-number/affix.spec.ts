import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrInputNumber } from './input-number';

@Component({
  imports: [WrFormField, WrInputNumber],
  template: `
    <wr-form-field label="Price" hint="Without tax">
      <wr-input-number data-k="field" [prefix]="prefix()" suffix="USD" />
    </wr-form-field>
    <wr-input-number data-k="alone" [suffix]="suffix()" />
  `,
})
class Host {
  readonly prefix = signal('$');
  readonly suffix = signal('kg');
}

describe('WrInputNumber prefix and suffix', () => {
  let fixture: ComponentFixture<Host>;

  const input = (key: string): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>(`[data-k="${key}"] input`)!;
  const described = (key: string): (string | undefined)[] =>
    (input(key).getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent?.trim());

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    document.body.append(fixture.nativeElement as HTMLElement);
    await fixture.whenStable();
  });

  afterEach(() => {
    const root = fixture.nativeElement as HTMLElement;
    fixture.destroy();
    root.remove();
  });

  it('describes the input by them, after what the field gives', () => {
    expect(described('field')).toEqual(['Without tax', '$', 'USD']);
    expect(described('alone')).toEqual(['kg']);
  });

  it('follows them as they change, and gives nothing for an empty one', async () => {
    fixture.componentInstance.prefix.set('');
    fixture.componentInstance.suffix.set('');
    await fixture.whenStable();

    expect(described('field')).toEqual(['Without tax', 'USD']);
    expect(input('alone').hasAttribute('aria-describedby')).toBe(false);
  });
});
