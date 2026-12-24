import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WrTable } from './table';

@Component({
  imports: [WrTable],
  template: `
    <button type="button" class="elsewhere">Elsewhere</button>
    <wr-table [columns]="columns" [items]="[]" [error]="error()" [loading]="loading()" (retry)="retry()" />
  `,
})
class Host {
  protected readonly columns = { name: { title: 'Name' } };
  readonly error = signal(true);
  readonly loading = signal(false);
  retries = 0;

  retry(): void {
    this.retries++;
    this.loading.set(true);
  }
}

describe('WrTable focus after "Try again"', () => {
  let fixture: ComponentFixture<Host>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const button = (): HTMLButtonElement => root().querySelector<HTMLButtonElement>('.wr-table__empty-label button')!;
  const scroll = (): HTMLElement => root().querySelector<HTMLElement>('.wr-table__scroll')!;

  async function mount(): Promise<void> {
    fixture = TestBed.createComponent(Host);
    document.body.append(root());
    await fixture.whenStable();
  }

  afterEach(() => {
    fixture.destroy();
    root().remove();
  });

  it('moves to the scroll area, which takes it only for that moment', async () => {
    await mount();
    button().focus();

    button().click();
    await fixture.whenStable();

    expect(fixture.componentInstance.retries).toBe(1);
    expect(document.activeElement).toBe(scroll());
    expect(scroll().getAttribute('tabindex')).toBe('-1');

    root().querySelector<HTMLButtonElement>('.elsewhere')!.focus();
    expect(scroll().hasAttribute('tabindex')).toBe(false);
  });

  it('moves when the load starts later than the press', async () => {
    await mount();
    button().focus();

    fixture.componentInstance.loading.set(true);
    await fixture.whenStable();

    expect(document.activeElement).toBe(scroll());
  });

  it('leaves focus that is elsewhere alone', async () => {
    await mount();
    const elsewhere = root().querySelector<HTMLButtonElement>('.elsewhere')!;
    elsewhere.focus();

    button().click();
    await fixture.whenStable();

    expect(document.activeElement).toBe(elsewhere);
  });
});
