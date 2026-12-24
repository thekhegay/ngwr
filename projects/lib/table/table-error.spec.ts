import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrTable } from './table';

@Component({
  imports: [WrTable],
  template: `
    <wr-table
      [columns]="columns"
      [items]="items()"
      [error]="error()"
      [loading]="loading()"
      [errorLabel]="label()"
      (retry)="retries = retries + 1"
    />
  `,
})
class Host {
  protected readonly columns = { name: { title: 'Name' } };
  readonly items = signal<readonly { id: number; name: string }[]>([]);
  readonly error = signal(true);
  readonly loading = signal(false);
  readonly label = signal<string | null>(null);
  retries = 0;
}

describe('WrTable error state', () => {
  let fixture: ComponentFixture<Host>;

  const el = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const row = (): HTMLElement | null => el().querySelector('.wr-table__empty-label');

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('shows the failure in the empty row, header kept, instead of the empty text', () => {
    expect(row()!.textContent).toContain('Could not load');
    expect(row()!.textContent).not.toContain('No data');
    expect(el().querySelector('thead')!.textContent).toContain('Name');
  });

  it('says the failure from a status box that was there before it', async () => {
    const status = (): HTMLElement => el().querySelector<HTMLElement>('[role="status"]')!;
    fixture.componentInstance.error.set(false);
    // This table was born failed, so its box holds back for a moment.
    await new Promise(resolve => setTimeout(resolve, 150));
    await fixture.whenStable();
    const box = status();
    expect(box.textContent.trim()).toBe('');

    fixture.componentInstance.error.set(true);
    await fixture.whenStable();

    expect(status()).toBe(box);
    expect(box.textContent.trim()).toBe('Could not load');
    expect(row()!.hasAttribute('role')).toBe(false);
  });

  it('takes the label from the input', () => {
    fixture.componentInstance.label.set('Users failed');
    fixture.detectChanges();
    expect(row()!.textContent).toContain('Users failed');
  });

  it('emits retry from the button', () => {
    row()!.querySelector<HTMLButtonElement>('button')!.click();
    expect(fixture.componentInstance.retries).toBe(1);
  });

  it('falls back to the empty text without an error', () => {
    fixture.componentInstance.error.set(false);
    fixture.detectChanges();
    expect(row()!.textContent).toContain('No data');
    expect(row()!.querySelector('button')).toBeNull();
  });

  it('yields to loading and to rows on screen', () => {
    fixture.componentInstance.loading.set(true);
    fixture.detectChanges();
    expect(row()).toBeNull();
    fixture.componentInstance.loading.set(false);
    fixture.componentInstance.items.set([{ id: 1, name: 'Ada' }]);
    fixture.detectChanges();
    expect(row()).toBeNull();
  });
});
