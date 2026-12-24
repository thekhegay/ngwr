import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { afterEach, describe, expect, it } from 'vitest';

import { WrOption } from './option';
import { WrSelect } from './select';

@Component({
  imports: [WrSelect],
  template: `<wr-select
    mode="tag"
    ariaLabel="Tags"
    clearable
    allowDuplicates
    [controlled]="controlled()"
    [maxTagCount]="cap()"
    [(value)]="value"
  />`,
})
class TagHost {
  readonly controlled = signal(false);
  readonly cap = signal(0);
  readonly value = signal<unknown>(['red', 'green']);
}

@Component({
  imports: [WrFormField, WrSelect, WrOption],
  template: `<wr-form-field label="Cities" hint="Pick some">
    <wr-select mode="multi" searchable [(value)]="value">
      <wr-option value="ber">Berlin</wr-option>
      <wr-option value="rom">Rome</wr-option>
    </wr-select>
  </wr-form-field>`,
})
class MultiHost {
  readonly value = signal<unknown>(['ber']);
}

describe('WrSelect chip picks', () => {
  let fixture: ComponentFixture<unknown>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const input = (): HTMLInputElement => root().querySelector<HTMLInputElement>('.wr-select__tag-input')!;
  const status = (): HTMLElement => root().querySelector<HTMLElement>('.wr-select__status')!;
  const said = (): string => status().textContent.trim();
  const described = (): (string | undefined)[] =>
    (input().getAttribute('aria-describedby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => document.getElementById(id)?.textContent?.trim());

  async function mount<T>(host: new () => T): Promise<T> {
    const created = TestBed.createComponent(host);
    fixture = created;
    document.body.append(created.nativeElement as HTMLElement);
    await created.whenStable();
    return created.componentInstance;
  }

  const key = async (name: string, text?: string): Promise<void> => {
    if (text !== undefined) {
      input().value = text;
      input().dispatchEvent(new Event('input', { bubbles: true }));
    }
    input().dispatchEvent(new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  };
  const click = async (element: Element): Promise<void> => {
    (element as HTMLElement).click();
    await fixture.whenStable();
  };

  afterEach(() => {
    fixture.destroy();
    root().remove();
  });

  it('describes the input by the drawn chips, the "+N more" one included', async () => {
    const host = await mount(TagHost);

    expect(described()).toEqual(['red', 'green']);

    host.cap.set(1);
    await fixture.whenStable();

    expect(described()).toEqual(['red', '+1 more']);
  });

  it('describes the input by the hint of its field first', async () => {
    await mount(MultiHost);

    expect(described()).toEqual(['Pick some', 'Berlin']);
  });

  it('has an empty status before anything is picked', async () => {
    await mount(TagHost);

    expect(status().getAttribute('role')).toBe('status');
    expect(said()).toBe('');
  });

  it('says a tag added and removed from the keyboard', async () => {
    await mount(TagHost);

    await key('Enter', 'blue');
    expect(said()).toBe('blue added');

    await key('Backspace', '');
    expect(said()).toBe('blue removed');
  });

  it('says a tag removed by its remove button', async () => {
    await mount(TagHost);

    await click(root().querySelector('.wr-select__chip-remove')!);

    expect(said()).toBe('red removed');
  });

  it('rewrites the region when the same words come twice', async () => {
    await mount(TagHost);
    await key('Enter', 'red');
    const first = status().textContent;

    await key('Enter', 'red');

    expect(said()).toBe('red added');
    expect(status().textContent).not.toBe(first);
  });

  it('says nothing about a clear or a value written from outside', async () => {
    const host = await mount(TagHost);

    host.value.set(['one']);
    await fixture.whenStable();
    expect(said()).toBe('');

    await click(root().querySelector('.wr-select__clear')!);
    expect(said()).toBe('');
  });

  it('says nothing about a paste of several tags', async () => {
    await mount(TagHost);
    const paste = new Event('paste', { bubbles: true, cancelable: true });
    Object.assign(paste, { clipboardData: { getData: () => 'a,b' } });

    input().dispatchEvent(paste);
    await fixture.whenStable();

    expect(root().querySelectorAll('.wr-select__chip')).toHaveLength(4);
    expect(said()).toBe('');
  });

  it('waits for a controlled value before saying what changed', async () => {
    const host = await mount(TagHost);
    host.controlled.set(true);
    await fixture.whenStable();

    await key('Enter', 'blue');
    expect(said()).toBe('');

    host.value.set(['red', 'green', 'blue']);
    await fixture.whenStable();
    expect(said()).toBe('blue added');
  });

  it('says an option picked and unpicked in the panel of a searchable multi', async () => {
    await mount(MultiHost);
    await click(input());
    input().dispatchEvent(new FocusEvent('focus'));
    await fixture.whenStable();
    const option = (name: string): Element =>
      [...document.querySelectorAll('.wr-select-panel .wr-option')].find(o => o.textContent.trim() === name)!;

    await click(option('Rome'));
    expect(said()).toBe('Rome added');

    await click(option('Berlin'));
    expect(said()).toBe('Berlin removed');
  });
});
