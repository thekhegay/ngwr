import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormField, form, required } from '@angular/forms/signals';

import { WrFormField } from 'ngwr/form';
import { WrList, WrListItem, type WrListSelection } from 'ngwr/list';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrListHarness } from './wr-list-harness';
import { WrListItemHarness } from './wr-list-item-harness';

@Component({
  imports: [WrList, WrListItem],
  template: `
    <wr-list
      ariaLabel="Folder"
      [selection]="selection()"
      [(value)]="value"
      [disabled]="disabled()"
      [readonly]="readonly()"
    >
      <wr-list-item value="inbox">
        <span ngProjectAs="[wrListItemLeading]">In</span>
        Inbox
        <span ngProjectAs="[wrListItemTrailing]">12</span>
      </wr-list-item>
      <wr-list-item value="sent">Sent</wr-list-item>
      <wr-list-item value="spam" disabled>Spam</wr-list-item>
    </wr-list>
    <wr-list ariaLabel="Shortcuts">
      <wr-list-item>Starred</wr-list-item>
    </wr-list>
  `,
})
class Host {
  readonly selection = signal<WrListSelection | null>('single');
  readonly value = signal<unknown>('inbox');
  readonly disabled = signal(false);
  readonly readonly = signal(false);
}

describe('WrListHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  const folders = (): Promise<WrListHarness> => loader.getHarness(WrListHarness.with({ label: 'Folder' }));

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('lists the rows by their own text', async () => {
    const list = await folders();

    expect(await list.getItemTexts()).toEqual(['Inbox', 'Sent', 'Spam']);
    expect((await list.getItems()).length).toBe(3);
    expect((await list.getItems({ disabled: true })).length).toBe(1);
  });

  it('tells a listbox from a plain list', async () => {
    const [list, shortcuts] = await loader.getAllHarnesses(WrListHarness);
    const [inbox] = await list.getItems();
    const [starred] = await shortcuts.getItems();

    expect([await list.isSelectable(), await list.isMultiple(), await inbox.isOption()]).toEqual([true, false, true]);
    expect([await shortcuts.isSelectable(), await starred.isOption(), await starred.isSelected()]).toEqual([
      false,
      false,
      false,
    ]);

    fixture.componentInstance.selection.set('multiple');
    fixture.componentInstance.value.set([]);
    await fixture.whenStable();

    expect(await list.isMultiple()).toBe(true);
  });

  it('selects a row by keyboard and reports the selection', async () => {
    const list = await folders();
    expect(await list.getSelection()).toEqual(['Inbox']);
    expect([await list.isSelected('Inbox'), await list.isSelected('Sent')]).toEqual([true, false]);

    await list.select('Sent');

    expect(fixture.componentInstance.value()).toBe('sent');
    expect(await list.getSelection()).toEqual(['Sent']);
    expect([await list.isSelected('Inbox'), await list.isSelected('Sent')]).toEqual([false, true]);
  });

  it('builds up a multiple selection and takes a row back out', async () => {
    fixture.componentInstance.selection.set('multiple');
    fixture.componentInstance.value.set(['inbox']);
    await fixture.whenStable();
    const list = await folders();

    await list.select('Sent');
    // Already selected: Enter here would toggle it off.
    await list.select('Inbox');
    expect(await list.getSelection()).toEqual(['Inbox', 'Sent']);

    await list.deselect('Inbox');
    await list.deselect('Inbox');

    expect(await list.getSelection()).toEqual(['Sent']);
    expect(fixture.componentInstance.value()).toEqual(['sent']);
  });

  it('refuses to clear the row of a single list', async () => {
    await expect((await folders()).deselect('Inbox')).rejects.toThrow(/"Inbox" is still selected/);
  });

  it('refuses a row that is not there, and names the ones that are', async () => {
    const list = await folders();

    await expect(list.select('Drafts')).rejects.toThrow(/select\(\): no row reads "Drafts".*Inbox, Sent, Spam/);
    await expect(list.isSelected('Drafts')).rejects.toThrow(/isSelected\(\): no row reads "Drafts"/);
  });

  it('refuses a disabled row, a disabled list, a readonly list and a plain list', async () => {
    const list = await folders();

    await expect(list.select('Spam')).rejects.toThrow(/"Spam" did not become selected/);

    fixture.componentInstance.readonly.set(true);
    await fixture.whenStable();
    expect([await list.isReadonly(), await list.isDisabled()]).toEqual([true, false]);
    await expect(list.select('Sent')).rejects.toThrow(/did not become selected/);

    fixture.componentInstance.readonly.set(false);
    fixture.componentInstance.disabled.set(true);
    await fixture.whenStable();
    expect([await list.isReadonly(), await list.isDisabled()]).toEqual([false, true]);
    expect((await list.getItems({ disabled: true })).length).toBe(3);
    await expect(list.select('Sent')).rejects.toThrow(/did not become selected/);

    const shortcuts = await loader.getHarness(WrListHarness.with({ selectable: false }));
    expect([await shortcuts.isReadonly(), await shortcuts.isDisabled(), await shortcuts.isInvalid()]).toEqual([
      false,
      false,
      false,
    ]);
    await expect(shortcuts.select('Starred')).rejects.toThrow(/did not become selected/);

    expect(fixture.componentInstance.value()).toBe('inbox');
  });

  it('narrows rows by text, selected and disabled, and lists by label and selectable', async () => {
    const texts = async (filters: Parameters<typeof WrListItemHarness.with>[0]): Promise<string[]> =>
      Promise.all((await loader.getAllHarnesses(WrListItemHarness.with(filters))).map(item => item.getText()));

    expect(await texts({ text: /^S/ })).toEqual(['Sent', 'Spam', 'Starred']);
    expect(await texts({ selected: true })).toEqual(['Inbox']);
    expect(await texts({ disabled: true })).toEqual(['Spam']);

    expect((await loader.getAllHarnesses(WrListHarness.with({ selectable: true }))).length).toBe(1);
    expect(await (await loader.getHarness(WrListHarness.with({ label: /^Short/ }))).getLabel()).toBe('Shortcuts');
  });
});

@Component({
  imports: [FormField, WrFormField, WrList, WrListItem],
  template: `
    <wr-form-field label="Folder" required>
      <wr-list selection="single" [formField]="mail.folder">
        <wr-list-item value="inbox">Inbox</wr-list-item>
        <wr-list-item value="sent">Sent</wr-list-item>
      </wr-list>
    </wr-form-field>
  `,
})
class FieldHost {
  readonly model = signal({ folder: '' });
  readonly mail = form(this.model, path => {
    required(path.folder, { message: 'Pick a folder.' });
  });
}

describe('WrListHarness inside a form field', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<FieldHost>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(FieldHost);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('takes its name from the field label, without the required star', async () => {
    expect(await (await loader.getHarness(WrListHarness.with({ label: 'Folder' }))).getLabel()).toBe('Folder');
  });

  it('is invalid once the field is touched, and valid once a row is picked', async () => {
    const list = await loader.getHarness(WrListHarness);
    const [inbox] = await list.getItems();
    expect(await list.isInvalid()).toBe(false);

    await inbox.focus();
    expect(await inbox.isFocused()).toBe(true);
    await list.blur();

    expect(fixture.componentInstance.mail.folder().touched()).toBe(true);
    expect(await list.isInvalid()).toBe(true);

    await list.select('Sent');

    expect(fixture.componentInstance.model().folder).toBe('sent');
    expect(await list.isInvalid()).toBe(false);
  });
});

@Component({
  imports: [WrList, WrListItem],
  template: `
    <wr-list wrap><wr-list-item>One</wr-list-item></wr-list>
    <wr-list><wr-list-item>Two</wr-list-item></wr-list>
  `,
})
class WrapHost {}

describe('WrListItemHarness and a wrapping row', () => {
  it('says which rows wrap', async () => {
    const fixture = TestBed.createComponent(WrapHost);
    const items = await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(WrListItemHarness);

    expect(await Promise.all(items.map(item => item.isWrapping()))).toEqual([true, false]);
  });
});
