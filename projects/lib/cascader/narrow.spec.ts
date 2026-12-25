import { type Direction, Directionality } from '@angular/cdk/bidi';
import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it, vi } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrCascader } from './cascader';
import { WrCascaderHarness } from './testing';
import type { WrCascaderOption } from './types';

const OPTIONS: readonly WrCascaderOption[] = [
  {
    value: 'eu',
    label: 'Europe',
    children: [
      { value: 'de', label: 'Germany', children: [{ value: 'ber', label: 'Berlin' }] },
      { value: 'fr', label: 'France', children: [{ value: 'par', label: 'Paris' }] },
    ],
  },
  { value: 'as', label: 'Asia', children: [{ value: 'jp', label: 'Japan' }] },
];

@Component({
  imports: [WrCascader],
  template: `<wr-cascader
    ariaLabel="Place"
    [options]="options"
    [(value)]="picked"
    [changeOnSelect]="changeOnSelect()"
  />`,
})
class Host {
  readonly options = OPTIONS;
  readonly picked = signal<unknown>([]);
  readonly changeOnSelect = signal(false);
}

/** A viewport too narrow for columns: one level at a time, under a back button. */
describe('WrCascader on a narrow screen', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let resize: (narrow: boolean) => Promise<void>;

  const trigger = (): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector('[role="combobox"]')!;
  const panel = (): HTMLElement => document.querySelector<HTMLElement>('.wr-cascader-panel')!;
  const tree = (): HTMLElement => document.getElementById(trigger().getAttribute('aria-controls')!)!;
  const back = (): HTMLButtonElement | null => document.querySelector<HTMLButtonElement>('.wr-cascader__back');
  const labels = (): string[] =>
    [...document.querySelectorAll('[role="treeitem"]')].map(item => item.textContent.trim());
  const item = (label: string): HTMLElement =>
    [...document.querySelectorAll<HTMLElement>('[role="treeitem"]')].find(i => i.textContent.trim() === label)!;

  async function setup(narrow: boolean): Promise<void> {
    const listeners = new Set<(event: { matches: boolean }) => void>();
    vi.stubGlobal('matchMedia', (query: string) => {
      const ours = query === '(max-width: 39.99rem)';
      return {
        matches: ours && narrow,
        addEventListener: (_type: string, listener: (event: { matches: boolean }) => void) => {
          if (ours) listeners.add(listener);
        },
        removeEventListener: () => undefined,
      };
    });
    resize = async matches => {
      listeners.forEach(listener => listener({ matches }));
      await settle();
    };
    fixture = TestBed.createComponent(Host);
    await settle();
  }

  async function settle(): Promise<void> {
    fixture.detectChanges();
    await fixture.whenStable();
  }

  async function click(el: HTMLElement): Promise<void> {
    el.click();
    await settle();
  }

  async function press(el: HTMLElement, key: string, init: KeyboardEventInit = {}): Promise<KeyboardEvent> {
    const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true, ...init });
    el.dispatchEvent(event);
    await settle();
    return event;
  }

  afterEach(() => {
    fixture.destroy();
    TestBed.resetTestingModule();
    vi.unstubAllGlobals();
  });

  it('opens on the roots, with no back button', async () => {
    await setup(true);
    await click(trigger());

    expect(labels()).toEqual(['Europe', 'Asia']);
    expect(back()).toBeNull();
    expect(tree()).toBe(panel());
    expect(panel().getAttribute('role')).toBe('tree');
  });

  it('shows the next level alone, under the parent, and moves focus into it', async () => {
    await setup(true);
    await click(trigger());
    await click(item('Europe'));

    expect(labels()).toEqual(['Germany', 'France']);
    expect(back()!.textContent.trim()).toBe('Europe');
    expect(back()!.getAttribute('aria-label')).toBe('Back to Europe');
    expect(document.activeElement).toBe(item('Germany'));
    expect(item('Germany').getAttribute('aria-level')).toBe('2');
    expect(item('Germany').getAttribute('aria-expanded')).toBe('false');
    expect(item('Germany').hasAttribute('aria-controls')).toBe(false);
  });

  it('keeps the back button outside the tree, and names the level', async () => {
    await setup(true);
    await click(trigger());
    await click(item('Europe'));

    expect(tree().getAttribute('role')).toBe('tree');
    expect(tree().contains(back())).toBe(false);
    expect(panel().contains(back())).toBe(true);
    expect(panel().hasAttribute('role')).toBe(false);
    const group = tree().querySelector('[role="group"]')!;
    expect(group.getAttribute('aria-label')).toBe('Europe');
    expect(group.hasAttribute('aria-labelledby')).toBe(false);
  });

  it('goes back by the button, and lands on the row that opened the level', async () => {
    await setup(true);
    await click(trigger());
    await click(item('Europe'));
    await click(item('Germany'));
    expect(back()!.textContent.trim()).toBe('Germany');

    await click(back()!);

    expect(labels()).toEqual(['Germany', 'France']);
    expect(document.activeElement).toBe(item('Germany'));

    await click(back()!);

    expect(back()).toBeNull();
    expect(document.activeElement).toBe(item('Europe'));
    expect(item('Europe').getAttribute('aria-expanded')).toBe('false');
  });

  it('marks the row that leads to the chosen value on every level', async () => {
    const marked = (): string[] =>
      [...document.querySelectorAll('.wr-cascader__opt--active')].map(row => row.textContent.trim());
    await setup(true);
    fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
    await settle();
    await click(trigger());
    expect(marked()).toEqual(['Berlin']);

    await click(back()!);
    expect(marked()).toEqual(['Germany']);
    expect(item('Germany').getAttribute('aria-expanded')).toBe('false');

    await click(back()!);
    expect(marked()).toEqual(['Europe']);

    // Down another branch: nothing there leads to the value.
    await click(item('Asia'));
    expect(marked()).toEqual([]);
  });

  it('walks in with ArrowRight and back with ArrowLeft', async () => {
    await setup(true);
    await click(trigger());
    await press(item('Europe'), 'ArrowRight');
    expect(document.activeElement).toBe(item('Germany'));

    await press(item('Germany'), 'ArrowLeft');

    expect(document.activeElement).toBe(item('Europe'));
    expect(back()).toBeNull();
  });

  it('mirrors both arrows under rtl', async () => {
    TestBed.configureTestingModule({
      providers: [
        {
          provide: Directionality,
          useValue: { value: 'rtl' as Direction, change: { subscribe: () => ({ unsubscribe: () => undefined }) } },
        },
      ],
    });
    await setup(true);
    await click(trigger());
    await press(item('Europe'), 'ArrowLeft');
    expect(document.activeElement).toBe(item('Germany'));

    await press(item('Germany'), 'ArrowRight');
    expect(document.activeElement).toBe(item('Europe'));
  });

  it('moves between the back button and the tree with Tab', async () => {
    await setup(true);
    await click(trigger());
    await click(item('Europe'));

    const up = await press(item('Germany'), 'Tab', { shiftKey: true });
    expect(up.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(back());

    const down = await press(back()!, 'Tab');
    expect(down.defaultPrevented).toBe(true);
    expect(document.activeElement).toBe(item('Germany'));
  });

  it('reopens on the level of the chosen value', async () => {
    await setup(true);
    fixture.componentInstance.picked.set(['eu', 'de', 'ber']);
    await settle();
    await click(trigger());

    expect(labels()).toEqual(['Berlin']);
    expect(item('Berlin').getAttribute('tabindex')).toBe('0');
    expect(item('Berlin').getAttribute('aria-selected')).toBe('true');
  });

  it('reopens a chosen branch on the level that holds it', async () => {
    await setup(true);
    fixture.componentInstance.changeOnSelect.set(true);
    fixture.componentInstance.picked.set(['eu', 'de']);
    await settle();
    await click(trigger());

    expect(labels()).toEqual(['Germany', 'France']);
    expect(item('Germany').getAttribute('aria-selected')).toBe('true');
    expect(item('Germany').getAttribute('tabindex')).toBe('0');
  });

  it('draws columns on a wide screen, and follows the query while open', async () => {
    await setup(false);
    await click(trigger());
    await click(item('Europe'));

    expect(labels()).toEqual(['Europe', 'Asia', 'Germany', 'France']);
    expect(back()).toBeNull();
    expect(tree()).toBe(panel());

    await resize(true);
    expect(labels()).toEqual(['Germany', 'France']);
    expect(back()).not.toBeNull();

    await resize(false);
    expect(labels()).toEqual(['Europe', 'Asia', 'Germany', 'France']);
    expect(back()).toBeNull();
  });

  it('lets the harness pick a path, from the roots and from a deeper level', async () => {
    await setup(true);
    const harness = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrCascaderHarness);

    await harness.selectPath(['Europe', 'Germany', 'Berlin']);
    expect(fixture.componentInstance.picked()).toEqual(['eu', 'de', 'ber']);

    await harness.selectPath(['Asia', 'Japan']);
    expect(fixture.componentInstance.picked()).toEqual(['as', 'jp']);

    await harness.selectPath(['Europe', 'France', 'Paris']);
    expect(fixture.componentInstance.picked()).toEqual(['eu', 'fr', 'par']);
  });

  it('gives the drilled panel its own width, by a hook', () => {
    const css = compileSass(`@use 'cascader/styles';`);

    expect(css).toMatch(/\.wr-cascader-panel--drilled \{[^}]*width: var\(--wr-cascader-level-width\)/);
  });
});
