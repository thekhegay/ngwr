import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { type MockInstance, afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrSelect } from './select';

interface Person {
  id: number;
  name: string;
}

const PEOPLE: readonly Person[] = [
  { id: 1, name: 'Ada' },
  { id: 2, name: 'Linus' },
];

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      ariaLabel="Person"
      [options]="options()"
      [displayWith]="display()"
      [valueWith]="valueWith()"
      [value]="value()"
    />
  `,
})
class Host {
  readonly options = signal<readonly (Person | string)[]>(PEOPLE);
  readonly display = signal<(item: Person | string) => string>(item => (typeof item === 'string' ? item : item.name));
  readonly valueWith = signal<((item: Person | string) => unknown) | null>(null);
  readonly value = signal<unknown>(null);
}

@Component({
  imports: [WrSelect],
  template: `<wr-select ariaLabel="Person" [options]="options" [value]="value()" />`,
})
class PlainHost {
  readonly options = PEOPLE;
  readonly value = signal<unknown>(null);
}

describe('WrSelect object options hints', () => {
  let warn: MockInstance<typeof console.warn>;

  const mount = (setup?: (host: Host) => void): void => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    setup?.(fixture.componentInstance);
    fixture.detectChanges();
  };
  const warnings = (): string[] => warn.mock.calls.map(call => String(call[0]));

  beforeEach(() => {
    warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => warn.mockRestore());

  it('names displayWith for object options with the default', () => {
    TestBed.resetTestingModule();
    TestBed.createComponent(PlainHost).detectChanges();
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('[displayWith]');
  });

  it('names valueWith for object options bound to a primitive value', () => {
    mount(host => {
      host.display.set(p => (p as Person).name);
      host.value.set(1);
    });
    expect(warnings()).toHaveLength(1);
    expect(warnings()[0]).toContain('[valueWith]');
  });

  it('warns once per input however often it re-renders', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(PlainHost);
    fixture.detectChanges();
    fixture.componentInstance.value.set(2);
    fixture.detectChanges();
    fixture.componentInstance.value.set(1);
    fixture.detectChanges();
    expect(warnings().filter(w => w.includes('[valueWith]'))).toHaveLength(1);
    expect(warnings().filter(w => w.includes('[displayWith]'))).toHaveLength(1);
  });

  it('stays quiet for primitive options and for a complete object setup', () => {
    mount(host => host.options.set(['a', 'b']));
    mount(host => {
      host.display.set(p => (p as Person).name);
      host.valueWith.set(p => (p as Person).id);
      host.value.set(1);
    });
    expect(warnings()).toEqual([]);
  });
});
