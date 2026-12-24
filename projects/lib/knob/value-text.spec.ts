import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrKnob } from './knob';

@Component({
  imports: [WrKnob],
  template: `<wr-knob ariaLabel="Gain" [value]="40" [suffix]="suffix()" />`,
})
class Host {
  readonly suffix = signal(' dB');
}

describe('WrKnob value text', () => {
  it('reads the value as drawn when there is a suffix, and only then', async () => {
    const fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    const slider = root.querySelector('[role="slider"]')!;

    expect(slider.getAttribute('aria-valuetext')).toBe('40 dB');
    expect(slider.getAttribute('aria-valuetext')).toBe(root.querySelector('.wr-knob__text')!.textContent.trim());

    fixture.componentInstance.suffix.set('');
    await fixture.whenStable();

    expect(slider.hasAttribute('aria-valuetext')).toBe(false);
  });
});
