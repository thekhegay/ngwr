import { readFileSync } from 'node:fs';
import { join } from 'node:path';

import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WrOption } from './option';
import { WrSelect } from './select';
import type { WrSelectMode } from './types';

@Component({
  imports: [WrSelect, WrOption],
  template: `
    <wr-select
      ariaLabel="Size"
      clearable
      [mode]="mode()"
      [selectAll]="selectAll()"
      [freeText]="freeText()"
      [controlled]="controlled()"
      [value]="value()"
      (valueChange)="changes.push($event)"
      (valueRequest)="requests.push($event)"
      (touch)="touched.set(touched() + 1)"
    >
      <wr-option value="sm">Small</wr-option>
      <wr-option value="md">Medium</wr-option>
      <wr-option value="lg">Large</wr-option>
    </wr-select>
  `,
})
class Host {
  readonly mode = signal<WrSelectMode | null>(null);
  readonly selectAll = signal(false);
  readonly freeText = signal(false);
  readonly controlled = signal(true);
  readonly value = signal<unknown>(null);
  readonly touched = signal(0);
  readonly changes: unknown[] = [];
  readonly requests: unknown[] = [];
}

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="tag"
      ariaLabel="Tags"
      [controlled]="controlled()"
      [maxItems]="maxItems()"
      [value]="value()"
      (valueChange)="changes.push($event)"
      (valueRequest)="requests.push($event)"
    />
  `,
})
class TagHost {
  readonly controlled = signal(true);
  readonly value = signal<readonly string[]>(['angular']);
  readonly maxItems = signal(0);
  readonly changes: unknown[] = [];
  readonly requests: unknown[] = [];
}

/**
 * A controlled select asks and never writes. The app binds a server value one
 * way, so every user edit has to come out as `valueRequest` and leave the
 * rendered value where the model is: a path that still wrote the model would
 * show a value the server never took.
 */
describe('WrSelect controlled', () => {
  let fixture: ComponentFixture<Host | TagHost>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  // The tag field is a plain text input with no listbox, so it has no combobox role.
  const trigger = (): HTMLElement => root().querySelector<HTMLElement>('[role="combobox"], input')!;
  const options = (): HTMLElement[] => [...document.querySelectorAll<HTMLElement>('.wr-select-panel [role="option"]')];
  const named = (text: string): HTMLElement => options().find(o => o.textContent.trim() === text)!;
  const label = (): string | undefined => root().querySelector('.wr-select__value')?.textContent?.trim();
  const chips = (): string[] =>
    [...root().querySelectorAll<HTMLElement>('.wr-select__chip-label')].map(c => c.textContent.trim());
  const selected = (): string[] =>
    options()
      .filter(o => o.getAttribute('aria-selected') === 'true')
      .map(o => o.textContent.trim());

  function mount<T extends Host | TagHost>(type: new () => T, setup: (host: T) => void = () => undefined): T {
    TestBed.resetTestingModule();
    const created = TestBed.createComponent(type);
    fixture = created;
    setup(created.componentInstance);
    fixture.detectChanges();
    return created.componentInstance;
  }

  const open = (): void => {
    if (trigger() instanceof HTMLInputElement) trigger().dispatchEvent(new Event('focus'));
    else trigger().click();
    fixture.detectChanges();
  };
  const click = (el: HTMLElement): void => {
    el.click();
    fixture.detectChanges();
  };
  const key = (name: string): void => {
    trigger().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    fixture.detectChanges();
  };
  const type = (text: string): void => {
    const field = trigger() as HTMLInputElement;
    field.value = text;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();
  };

  afterEach(() => fixture.destroy());

  describe('single', () => {
    it('asks for the picked option, keeps the value it had, and closes', () => {
      const host = mount(Host, h => h.value.set('sm'));
      open();
      click(named('Medium'));

      expect(host.requests).toEqual(['md']);
      expect(host.changes).toEqual([]);
      expect(label()).toBe('Small');
      expect(trigger().getAttribute('aria-expanded')).toBe('false');
      expect(host.touched()).toBe(1);
    });

    it('shows the new value once the app writes it', () => {
      const host = mount(Host, h => h.value.set('sm'));
      open();
      click(named('Medium'));

      host.value.set('md');
      fixture.detectChanges();

      expect(label()).toBe('Medium');
      expect(host.requests).toEqual(['md']);
    });

    it('asks from the keyboard too', () => {
      const host = mount(Host);
      open();
      key('ArrowDown');
      key('Enter');

      expect(host.requests).toHaveLength(1);
      expect(host.changes).toEqual([]);
      expect(label()).toBeUndefined();
    });

    it('writes the model and asks for nothing when not controlled', () => {
      const host = mount(Host, h => h.controlled.set(false));
      open();
      click(named('Medium'));

      expect(host.changes).toEqual(['md']);
      expect(host.requests).toEqual([]);
      expect(label()).toBe('Medium');
    });
  });

  describe('multi', () => {
    const multi = (host: Host): void => {
      host.mode.set('multi');
      host.value.set(['sm']);
    };

    it('asks for the toggled list and leaves the chips and the checks alone', () => {
      const host = mount(Host, multi);
      open();
      click(named('Medium'));

      expect(host.requests).toEqual([['sm', 'md']]);
      expect(host.changes).toEqual([]);
      expect(chips()).toEqual(['Small']);
      expect(selected()).toEqual(['Small']);

      click(named('Small'));
      expect(host.requests.at(-1)).toEqual([]);
      expect(chips()).toEqual(['Small']);
    });

    it('shows the list the app writes back', () => {
      const host = mount(Host, multi);
      open();
      click(named('Medium'));

      host.value.set(['sm', 'md']);
      fixture.detectChanges();

      expect(chips()).toEqual(['Small', 'Medium']);
      expect(selected()).toEqual(['Small', 'Medium']);
    });

    it('asks to remove a chip without removing it', () => {
      const host = mount(Host, h => {
        h.mode.set('multi');
        h.value.set(['sm', 'md']);
      });
      click(root().querySelector<HTMLElement>('.wr-select__chip-remove')!);

      expect(host.requests).toEqual([['md']]);
      expect(host.changes).toEqual([]);
      expect(chips()).toEqual(['Small', 'Medium']);
    });

    it('asks to clear without clearing', () => {
      const host = mount(Host, multi);
      click(root().querySelector<HTMLElement>('.wr-select__clear')!);

      expect(host.requests).toEqual([[]]);
      expect(host.changes).toEqual([]);
      expect(chips()).toEqual(['Small']);
    });

    it('asks for every option from the select-all row', () => {
      const host = mount(Host, h => {
        multi(h);
        h.selectAll.set(true);
      });
      open();
      click(document.querySelector<HTMLElement>('.wr-select-panel__select-all')!);

      expect(host.requests).toEqual([['sm', 'md', 'lg']]);
      expect(host.changes).toEqual([]);
      expect(chips()).toEqual(['Small']);
    });

    it('removes the chip and asks for nothing when not controlled', () => {
      const host = mount(Host, h => {
        multi(h);
        h.controlled.set(false);
      });
      click(root().querySelector<HTMLElement>('.wr-select__chip-remove')!);

      expect(host.changes).toEqual([[]]);
      expect(host.requests).toEqual([]);
      expect(chips()).toEqual([]);
    });
  });

  describe('search', () => {
    it('asks to clear a selection and keeps showing it', () => {
      const host = mount(Host, h => {
        h.mode.set('search');
        h.value.set('sm');
      });
      click(root().querySelector<HTMLElement>('.wr-select__clear')!);

      expect(host.requests).toEqual([null]);
      expect(host.changes).toEqual([]);
      expect((trigger() as HTMLInputElement).value).toBe('Small');
    });

    it('asks for a free-text query instead of taking it', () => {
      const host = mount(Host, h => {
        h.mode.set('search');
        h.freeText.set(true);
      });
      open();
      type('Huge');
      key('Enter');

      expect(host.requests).toEqual(['Huge']);
      expect(host.changes).toEqual([]);
    });
  });

  describe('tag', () => {
    const enter = (text: string): void => {
      type(text);
      key('Enter');
    };

    it('asks for the list with the new tag and adds no chip', () => {
      const host = mount(TagHost);
      enter('signals');

      expect(host.requests).toEqual([['angular', 'signals']]);
      expect(host.changes).toEqual([]);
      expect(chips()).toEqual(['angular']);

      host.value.set(['angular', 'signals']);
      fixture.detectChanges();
      expect(chips()).toEqual(['angular', 'signals']);
    });

    const paste = (text: string): void => {
      const event = new Event('paste', { bubbles: true, cancelable: true });
      Object.assign(event, { clipboardData: { getData: (): string => text } });
      trigger().dispatchEvent(event);
      fixture.detectChanges();
    };

    it('asks once with every pasted tag', () => {
      const host = mount(TagHost);
      paste('a, b, c');

      expect(host.requests).toEqual([['angular', 'a', 'b', 'c']]);
      expect(chips()).toEqual(['angular']);
    });

    it('takes a repeated pasted tag once', () => {
      const host = mount(TagHost);
      paste('a, a');

      expect(host.requests).toEqual([['angular', 'a']]);
      expect(chips()).toEqual(['angular']);
    });

    it('cuts a paste at maxItems', () => {
      const host = mount(TagHost, h => h.maxItems.set(3));
      paste('a, b, c');

      expect(host.requests).toEqual([['angular', 'a', 'b']]);
      expect(chips()).toEqual(['angular']);
    });

    it('asks for nothing when no pasted tag is accepted', () => {
      const host = mount(TagHost);
      paste('angular');

      expect(host.requests).toEqual([]);
      expect(chips()).toEqual(['angular']);
    });

    it('adds every pasted tag in one change when not controlled', () => {
      const host = mount(TagHost, h => h.controlled.set(false));
      paste('a, b, c');

      expect(host.changes).toEqual([['angular', 'a', 'b', 'c']]);
      expect(chips()).toEqual(['angular', 'a', 'b', 'c']);
    });

    it('adds the tag and asks for nothing when not controlled', () => {
      const host = mount(TagHost, h => h.controlled.set(false));
      enter('signals');

      expect(host.changes).toEqual([['angular', 'signals']]);
      expect(host.requests).toEqual([]);
      expect(chips()).toEqual(['angular', 'signals']);
    });
  });

  it('has one line that writes the model, so no user path can skip the request', () => {
    const source = readFileSync(join(process.cwd(), 'projects/lib/select/select.ts'), 'utf8');

    expect(source.match(/\bvalue\.(?:set|update)\(/g)).toEqual(['value.set(']);
    expect(source).toMatch(
      /if \(this\.controlled\(\)\) this\.valueRequest\.emit\(next\);\s+else this\.value\.set\(next\);/
    );
  });
});
