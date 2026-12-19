import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSelect } from './select';

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="search"
      serverSearch
      ariaLabel="City"
      [options]="[]"
      [error]="error()"
      [retryable]="retryable()"
      (searchRetry)="retries = retries + 1"
    />
  `,
})
class Host {
  readonly error = signal(true);
  readonly retryable = signal(false);
  retries = 0;
}

@Component({
  imports: [WrSelect],
  template: `<wr-select mode="search" ariaLabel="City" [loader]="load" [error]="true" />`,
})
class LoaderHost {
  readonly load = (): Promise<readonly string[]> => Promise.resolve([]);
}

describe('WrSelect error for a host-driven search', () => {
  let fixture: ComponentFixture<Host>;

  const field = (): HTMLInputElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!;
  const errorRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__error');
  const emptyRow = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-select-panel__empty');

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    field().click();
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('shows the error row in place of "no results"', () => {
    expect(errorRow()!.textContent.trim()).toBe('Could not load results');
    expect(emptyRow()).toBeNull();
    expect(errorRow()!.getAttribute('aria-disabled')).toBe('true');
  });

  it('goes back to "no results" once the host clears it', () => {
    fixture.componentInstance.error.set(false);
    fixture.detectChanges();

    expect(errorRow()).toBeNull();
    expect(emptyRow()).not.toBeNull();
  });

  it('emits retry from the button and from Enter, under retryable', () => {
    fixture.componentInstance.retryable.set(true);
    fixture.detectChanges();

    errorRow()!.querySelector<HTMLElement>('.wr-select-panel__retry')!.click();
    expect(fixture.componentInstance.retries).toBe(1);

    field().dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
    expect(fixture.componentInstance.retries).toBe(2);
  });

  it('offers no retry without retryable', () => {
    expect(errorRow()!.querySelector('.wr-select-panel__retry')).toBeNull();
    expect(fixture.componentInstance.retries).toBe(0);
  });
});

describe('WrSelect error beside a loader', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('leaves the error row to the loader', () => {
    const fixture = TestBed.createComponent(LoaderHost);
    fixture.detectChanges();
    (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__search-input')!.click();
    fixture.detectChanges();

    expect(document.querySelector('.wr-select-panel__error')).toBeNull();
    fixture.destroy();
  });
});
