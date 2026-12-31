/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrSelect } from 'ngwr/select';
import { describe, expect, it } from 'vitest';

import { WrSelectHarness } from './testing';

@Component({
  imports: [WrSelect],
  template: `
    <wr-select
      mode="tag"
      [keepRejected]="keep()"
      [validate]="isEmail"
      [(value)]="tags"
      (tagRejected)="rejected.push($event)"
    />
  `,
})
class Host {
  readonly keep = signal(true);
  readonly tags = signal<readonly string[]>([]);
  readonly rejected: string[] = [];
  readonly isEmail = (value: string): boolean => /^\S+@\S+\.\S+$/.test(value);
}

describe('<wr-select mode="tag"> refused text', () => {
  async function setup(keep = true): Promise<{
    fixture: ComponentFixture<Host>;
    host: Host;
    select: WrSelectHarness;
    field: HTMLInputElement;
  }> {
    const fixture = TestBed.createComponent(Host);
    fixture.componentInstance.keep.set(keep);
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSelectHarness);
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLInputElement>('.wr-select__tag-input')!;
    return { fixture, host: fixture.componentInstance, select, field };
  }

  async function type(fixture: ComponentFixture<Host>, field: HTMLInputElement, text: string): Promise<void> {
    field.value = text;
    field.dispatchEvent(new Event('input'));
    await fixture.whenStable();
  }

  async function press(fixture: ComponentFixture<Host>, field: HTMLInputElement, key: string): Promise<void> {
    field.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }));
    await fixture.whenStable();
  }

  async function paste(fixture: ComponentFixture<Host>, field: HTMLInputElement, text: string): Promise<void> {
    const event = new Event('paste', { bubbles: true, cancelable: true });
    Object.defineProperty(event, 'clipboardData', { value: { getData: () => text } });
    field.dispatchEvent(event);
    await fixture.whenStable();
  }

  it('drops it as before without keepRejected, and still reports it', async () => {
    const { fixture, host, select, field } = await setup(false);
    await type(fixture, field, 'ada@ngwr');
    await press(fixture, field, 'Enter');

    expect(await select.getDraftText()).toBe('');
    expect(host.rejected).toEqual(['ada@ngwr']);
  });

  it.each(['Enter', ','])('keeps it on %s, to be corrected', async key => {
    const { fixture, host, select, field } = await setup();
    await type(fixture, field, 'ada@ngwr');
    await press(fixture, field, key);

    expect(await select.getDraftText()).toBe('ada@ngwr');
    expect(host.tags()).toEqual([]);
    expect(host.rejected).toEqual(['ada@ngwr']);

    await type(fixture, field, 'ada@ngwr.dev');
    await press(fixture, field, key);
    expect(await select.getDraftText()).toBe('');
    expect(host.tags()).toEqual(['ada@ngwr.dev']);
  });

  it('keeps it when the separator arrives as text', async () => {
    const { fixture, host, select, field } = await setup();
    await type(fixture, field, 'ada@ngwr,');

    expect(await select.getDraftText()).toBe('ada@ngwr');
    expect(host.rejected).toEqual(['ada@ngwr']);
  });

  it('takes the good pieces of a paste and keeps the refused ones', async () => {
    const { fixture, host, select, field } = await setup();
    await paste(fixture, field, 'ada@ngwr.dev, grace, linus');

    expect(host.tags()).toEqual(['ada@ngwr.dev']);
    expect(await select.getDraftText()).toBe('grace, linus');

    // Editing kept text is not a commit, though it holds a separator.
    await type(fixture, field, 'grace@ngwr.dev, linus');
    expect(host.tags()).toEqual(['ada@ngwr.dev']);

    await press(fixture, field, 'Enter');
    expect(host.tags()).toEqual(['ada@ngwr.dev', 'grace@ngwr.dev']);
    expect(await select.getDraftText()).toBe('linus');
  });

  it('keeps it when the field is left', async () => {
    const { fixture, host, select, field } = await setup();
    await type(fixture, field, 'ada');
    field.dispatchEvent(new Event('blur'));
    await fixture.whenStable();

    expect(await select.getDraftText()).toBe('ada');
    expect(host.tags()).toEqual([]);
    expect(host.rejected).toEqual(['ada']);
  });
});
