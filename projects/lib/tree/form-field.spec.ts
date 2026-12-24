import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrTree } from './tree';
import type { WrTreeNode } from './types';

@Component({
  imports: [WrFormField, WrTree],
  template: `
    <wr-form-field data-k="field" label="Department" required>
      <wr-tree openOn="overlay" placeholder="Top level" [nodes]="nodes" [ariaLabel]="own()" />
    </wr-form-field>
    <wr-tree data-k="alone" openOn="overlay" placeholder="Top level" [nodes]="nodes" />
  `,
})
class Host {
  readonly own = signal<string | null>(null);
  readonly nodes: readonly WrTreeNode[] = [{ id: 'a', label: 'Sales' }];
}

describe('WrTree overlay trigger in a form field', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const trigger = (key: string): HTMLButtonElement =>
    root().querySelector<HTMLButtonElement>(`[data-k="${key}"] .wr-tree__trigger`)!;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  afterEach(() => fixture.destroy());

  it('is named by the field label and marked required', () => {
    const label = root().querySelector('label')!;

    expect(trigger('field').getAttribute('aria-labelledby')).toBe(label.id);
    expect(trigger('field').hasAttribute('aria-label')).toBe(false);
    expect(trigger('field').getAttribute('aria-required')).toBe('true');
  });

  it('is what the label points at, so a click on the label opens it', async () => {
    const label = root().querySelector('label')!;
    expect(label.control).toBe(trigger('field'));

    label.click();
    await fixture.whenStable();

    expect(trigger('field').getAttribute('aria-expanded')).toBe('true');
  });

  it('keeps its own ariaLabel ahead of the field label', async () => {
    fixture.componentInstance.own.set('Parent department');
    await fixture.whenStable();

    expect(trigger('field').getAttribute('aria-label')).toBe('Parent department');
    expect(trigger('field').hasAttribute('aria-labelledby')).toBe(false);
  });

  it('takes nothing outside a field', () => {
    expect(trigger('alone').getAttribute('aria-label')).toBe('Top level');
    expect(trigger('alone').hasAttribute('id')).toBe(false);
    expect(trigger('alone').hasAttribute('aria-labelledby')).toBe(false);
    expect(trigger('alone').hasAttribute('aria-required')).toBe(false);
  });
});
