import { ConfigurableFocusTrapFactory } from '@angular/cdk/a11y';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrCommandPalette } from './command-palette';

@Component({
  imports: [WrCommandPalette],
  template: `<wr-command-palette [items]="[]" [(open)]="open" [loading]="loading()" />`,
})
class Host {
  readonly open = signal(true);
  readonly loading = signal(true);
}

describe('WrCommandPalette status box', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const said = (): string => root().querySelector('[role="status"]')!.textContent.trim();

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    TestBed.configureTestingModule({ providers: [ConfigurableFocusTrapFactory] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('opens empty and takes its text a moment later, so it is read', () => {
    expect(said()).toBe('');

    vi.advanceTimersByTime(100);
    fixture.detectChanges();

    expect(said()).toBe('Searching…');
  });

  it('starts empty again when the palette is reopened', () => {
    vi.advanceTimersByTime(100);
    fixture.componentInstance.open.set(false);
    fixture.detectChanges();
    fixture.componentInstance.open.set(true);
    fixture.detectChanges();

    expect(said()).toBe('');
  });
});
