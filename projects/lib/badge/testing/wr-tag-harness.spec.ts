import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrTag } from 'ngwr/badge';
import type { WrColor } from 'ngwr/theme';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrTagHarness } from './wr-tag-harness';

@Component({
  imports: [WrTag],
  template: `
    <wr-tag [color]="color()" [loading]="loading()" closable (removed)="removals = removals + 1">Angular</wr-tag>
    <wr-tag color="success" size="lg" outlined [(selected)]="open">Open</wr-tag>
    <wr-tag>Plain</wr-tag>
  `,
})
class Host {
  readonly color = signal<WrColor | null>('danger');
  readonly loading = signal(false);
  readonly open = signal(true);
  removals = 0;
}

describe('WrTagHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('reads the label alone, with a spinner and a remove button beside it', async () => {
    const tag = await loader.getHarness(WrTagHarness);
    expect(await tag.getText()).toBe('Angular');

    fixture.componentInstance.loading.set(true);
    await fixture.whenStable();

    expect(await tag.getText()).toBe('Angular');
  });

  it('reads the colour, not the size or the style', async () => {
    const [angular, open, plain] = await loader.getAllHarnesses(WrTagHarness);

    expect([await angular.getColor(), await open.getColor(), await plain.getColor()]).toEqual([
      'danger',
      'success',
      'primary',
    ]);

    fixture.componentInstance.color.set(null);
    await fixture.whenStable();

    expect(await angular.getColor()).toBeNull();
  });

  it('removes through the button, which is named after the tag', async () => {
    const tag = await loader.getHarness(WrTagHarness);

    expect([await tag.isClosable(), await tag.getRemoveLabel()]).toEqual([true, 'Remove Angular']);

    await tag.remove();
    expect(fixture.componentInstance.removals).toBe(1);
  });

  it('refuses to remove a tag that is not closable', async () => {
    const plain = await loader.getHarness(WrTagHarness.with({ text: 'Plain' }));

    expect([await plain.isClosable(), await plain.getRemoveLabel()]).toEqual([false, null]);
    await expect(plain.remove()).rejects.toThrow(/not `closable`/);
  });

  it('reports the loading state', async () => {
    const tag = await loader.getHarness(WrTagHarness);
    expect(await tag.isLoading()).toBe(false);

    fixture.componentInstance.loading.set(true);
    await fixture.whenStable();

    expect(await tag.isLoading()).toBe(true);
  });

  it('reports a pressed toggle, and a plain tag as not pressed', async () => {
    const [, open, plain] = await loader.getAllHarnesses(WrTagHarness);
    expect([await open.isSelected(), await plain.isSelected()]).toEqual([true, false]);

    fixture.componentInstance.open.set(false);
    await fixture.whenStable();

    expect(await open.isSelected()).toBe(false);
  });

  it('narrows by text, closable and selected', async () => {
    const texts = async (filters: Parameters<typeof WrTagHarness.with>[0]): Promise<string[]> =>
      Promise.all((await loader.getAllHarnesses(WrTagHarness.with(filters))).map(tag => tag.getText()));

    expect(await texts({})).toEqual(['Angular', 'Open', 'Plain']);
    expect(await texts({ text: /^P/ })).toEqual(['Plain']);
    expect(await texts({ closable: true })).toEqual(['Angular']);
    expect(await texts({ selected: true })).toEqual(['Open']);
    expect(await texts({ selected: false })).toEqual(['Angular', 'Plain']);
  });
});
