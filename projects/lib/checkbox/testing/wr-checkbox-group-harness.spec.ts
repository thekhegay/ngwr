import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrCheckbox, WrCheckboxGroup } from 'ngwr/checkbox';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrCheckboxGroupHarness } from './wr-checkbox-group-harness';

@Component({
  imports: [WrCheckbox, WrCheckboxGroup],
  template: `
    <wr-checkbox-group [(value)]="toppings" [readonly]="readonly()">
      <wr-checkbox checkboxValue="olives">Olives</wr-checkbox>
      <wr-checkbox checkboxValue="ham">Ham</wr-checkbox>
      <wr-checkbox checkboxValue="tuna" [disabled]="true">Tuna</wr-checkbox>
    </wr-checkbox-group>

    <wr-checkbox-group [(value)]="sides" [disabled]="true">
      <wr-checkbox checkboxValue="fries">Fries</wr-checkbox>
    </wr-checkbox-group>
  `,
})
class Host {
  readonly toppings = signal<unknown[]>(['ham']);
  readonly sides = signal<unknown[]>([]);
  readonly readonly = signal(false);
}

/** Used exactly as a consumer would: through the loader, with no internals touched. */
describe('WrCheckboxGroupHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;

  beforeEach(() => {
    TestBed.resetTestingModule();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('reads its own boxes and which of them are ticked', async () => {
    const [toppings, sides] = await loader.getAllHarnesses(WrCheckboxGroupHarness);

    expect(await toppings.getCheckboxLabels()).toEqual(['Olives', 'Ham', 'Tuna']);
    expect(await toppings.getCheckedLabels()).toEqual(['Ham']);
    expect(await toppings.getCheckedValues()).toEqual(['ham']);
    expect(await sides.getCheckboxLabels()).toEqual(['Fries']);
    expect(await sides.getCheckedValues()).toEqual([]);
  });

  it('ticks by label and by value, unticks, and writes the array back', async () => {
    const toppings = await loader.getHarness(WrCheckboxGroupHarness.with({ disabled: false }));

    await toppings.check({ label: 'Olives' });
    expect(await toppings.getCheckedValues()).toEqual(['olives', 'ham']);
    expect(fixture.componentInstance.toppings()).toEqual(['ham', 'olives']);

    await toppings.uncheck({ checkboxValue: 'ham' });
    expect(await toppings.getCheckedLabels()).toEqual(['Olives']);
    expect(fixture.componentInstance.toppings()).toEqual(['olives']);

    // Already in the asked state: nothing to click, nothing to throw.
    await toppings.check({ checkboxValue: 'olives' });
    expect(fixture.componentInstance.toppings()).toEqual(['olives']);
  });

  it('reports a disabled group and narrows by it', async () => {
    const [toppings, sides] = await loader.getAllHarnesses(WrCheckboxGroupHarness);

    expect(await toppings.isDisabled()).toBe(false);
    expect(await sides.isDisabled()).toBe(true);
    expect(await loader.getAllHarnesses(WrCheckboxGroupHarness.with({ disabled: true }))).toHaveLength(1);
    expect(await toppings.isInvalid()).toBe(false);
  });

  it('throws for a box that does not exist or does not move', async () => {
    const [toppings, sides] = await loader.getAllHarnesses(WrCheckboxGroupHarness);

    await expect(toppings.check({ label: 'Pineapple' })).rejects.toThrow(/This group offers: Olives, Ham, Tuna/);
    await expect(toppings.check({ label: 'Tuna' })).rejects.toThrow(/did not change/);
    await expect(sides.check({ label: 'Fries' })).rejects.toThrow(/did not change/);

    fixture.componentInstance.readonly.set(true);
    fixture.detectChanges();
    await expect(toppings.check({ label: 'Olives' })).rejects.toThrow(/did not change/);
    expect(fixture.componentInstance.toppings()).toEqual(['ham']);
  });
});
