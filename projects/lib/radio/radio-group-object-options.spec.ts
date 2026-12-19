import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrRadioGroup } from './radio-group';

interface Plan {
  id: number;
  name: string;
}

@Component({
  imports: [WrRadioGroup],
  template: `<wr-radio-group ariaLabel="Plan" [options]="options" [displayWith]="display()" [value]="value()" />`,
})
class Host {
  readonly options: readonly Plan[] = [
    { id: 1, name: 'Free' },
    { id: 2, name: 'Pro' },
  ];
  readonly display = signal<(item: Plan) => string>(item => item.name.toUpperCase());
  readonly value = signal<unknown>(null);
}

@Component({
  imports: [WrRadioGroup],
  template: `<wr-radio-group ariaLabel="Plan" [options]="options" [value]="value()" />`,
})
class PlainHost {
  readonly options: readonly Plan[] = [
    { id: 1, name: 'Free' },
    { id: 2, name: 'Pro' },
  ];
  readonly value = signal<unknown>(null);
}

describe('WrRadioGroup object options hints', () => {
  let warn: MockInstance<typeof console.warn>;

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    TestBed.resetTestingModule();
  });
  afterEach(() => warn.mockRestore());

  it('names displayWith, and valueWith for a primitive value, once each', () => {
    const fixture = TestBed.createComponent(PlainHost);
    fixture.componentInstance.value.set(1);
    fixture.detectChanges();
    fixture.componentInstance.value.set(2);
    fixture.detectChanges();

    const text = warn.mock.calls.map(call => String(call[0]));
    expect(text.filter(w => w.includes('[displayWith]'))).toHaveLength(1);
    expect(text.filter(w => w.includes('[valueWith]'))).toHaveLength(1);
  });

  it('stays quiet once displayWith is set and the value is the item', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.display.set(item => item.name);
    fixture.componentInstance.value.set(fixture.componentInstance.options[0]);
    fixture.detectChanges();

    expect(warn).not.toHaveBeenCalled();
  });
});
