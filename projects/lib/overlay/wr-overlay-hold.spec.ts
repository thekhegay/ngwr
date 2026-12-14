import { Component, Directive, type Signal, input, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { beforeEach, describe, expect, it } from 'vitest';

import { wrMarkHeld } from './wr-overlay-hold';

@Directive({ selector: '[wrSpecHeld]' })
class Held {
  readonly source = input.required<Signal<boolean>>({ alias: 'wrSpecHeld' });

  constructor() {
    wrMarkHeld((() => this.source()()) as Signal<boolean>);
  }
}

@Component({
  imports: [Held, WrButton],
  template: `
    <a wr-btn class="link" [wrSpecHeld]="saving" [disabled]="off()">Cancel</a>
    <wr-btn class="element" [wrSpecHeld]="saving" [disabled]="off()">Cancel</wr-btn>
  `,
})
class Host {
  readonly saving = signal(false);
  readonly off = signal(false);
}

/** The button writes `aria-disabled` from its own state, the hold writes it over that. */
describe('wrMarkHeld', () => {
  let fixture: ComponentFixture<Host>;

  const settle = async (): Promise<void> => {
    fixture.detectChanges();
    await fixture.whenStable();
  };
  const marks = (): (string | null)[] =>
    ['.link', '.element'].map(
      s => (fixture.nativeElement as HTMLElement).querySelector(s)?.getAttribute('aria-disabled') ?? null
    );

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await settle();
  });

  it('marks the host only while held', async () => {
    expect(marks()).toEqual([null, null]);
    fixture.componentInstance.saving.set(true);
    await settle();
    expect(marks()).toEqual(['true', 'true']);
    fixture.componentInstance.saving.set(false);
    await settle();
    expect(marks()).toEqual([null, null]);
  });

  it('leaves a button that was disabled during the hold marked after it', async () => {
    fixture.componentInstance.saving.set(true);
    await settle();
    fixture.componentInstance.off.set(true);
    await settle();
    fixture.componentInstance.saving.set(false);
    await settle();

    expect(marks()).toEqual(['true', 'true']);
  });

  it('stays marked while held when the button is enabled, and is clear after', async () => {
    fixture.componentInstance.off.set(true);
    await settle();
    fixture.componentInstance.saving.set(true);
    await settle();
    fixture.componentInstance.off.set(false);
    await settle();
    expect(marks()).toEqual(['true', 'true']);

    fixture.componentInstance.saving.set(false);
    await settle();
    expect(marks()).toEqual([null, null]);
  });

  it('is clear after a hold and a disabled state that end together', async () => {
    fixture.componentInstance.saving.set(true);
    fixture.componentInstance.off.set(true);
    await settle();
    expect(marks()).toEqual(['true', 'true']);

    fixture.componentInstance.saving.set(false);
    fixture.componentInstance.off.set(false);
    await settle();
    expect(marks()).toEqual([null, null]);
  });
});
