import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrStatistic } from 'ngwr/statistic';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrStatisticHarness } from './wr-statistic-harness';

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic label="Revenue" [value]="value()" prefix="$" suffix="USD" [delta]="delta()" [animate]="false" />
    <wr-statistic [value]="null" />
    <wr-statistic label="Overdue" [value]="7" [animate]="false" [(pressed)]="pressed" />
  `,
})
class Host {
  readonly value = signal<number | string | null>(9512);
  readonly delta = signal<number | null>(12.4);
  readonly pressed = signal(false);
}

describe('WrStatisticHarness', () => {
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

  it('reads the caption, the figure and what stands around it', async () => {
    const [revenue, bare] = await loader.getAllHarnesses(WrStatisticHarness);

    expect([
      await revenue.getLabel(),
      await revenue.getValueText(),
      await revenue.getPrefix(),
      await revenue.getSuffix(),
    ]).toEqual(['Revenue', '9,512', '$', 'USD']);
    expect([await bare.getLabel(), await bare.getValueText(), await bare.getPrefix(), await bare.getSuffix()]).toEqual([
      null,
      '—',
      null,
      null,
    ]);
  });

  it('reads a string value as it was given', async () => {
    const revenue = await loader.getHarness(WrStatisticHarness);

    fixture.componentInstance.value.set('n/a');
    await fixture.whenStable();

    expect(await revenue.getValueText()).toBe('n/a');
  });

  it('reads the delta and which way it points', async () => {
    const [revenue, bare] = await loader.getAllHarnesses(WrStatisticHarness);
    const delta = async (): Promise<unknown[]> => [await revenue.getDeltaDirection(), await revenue.getDeltaText()];

    expect(await delta()).toEqual(['up', '+12.4%']);

    fixture.componentInstance.delta.set(-3);
    await fixture.whenStable();
    expect(await delta()).toEqual(['down', '-3%']);

    fixture.componentInstance.delta.set(0);
    await fixture.whenStable();
    expect(await delta()).toEqual(['flat', '0%']);

    expect([await bare.getDeltaDirection(), await bare.getDeltaText()]).toEqual([null, null]);
  });

  it('refuses to name a direction the delta does not carry', async () => {
    const revenue = await loader.getHarness(WrStatisticHarness);
    (fixture.nativeElement as HTMLElement)
      .querySelector('.wr-statistic__delta')!
      .classList.remove('wr-statistic__delta--up');

    await expect(revenue.getDeltaDirection()).rejects.toThrow(/no direction modifier/);
  });

  it('reads and flips a toggle card, and refuses to toggle a static one', async () => {
    const overdue = await loader.getHarness(WrStatisticHarness.with({ label: 'Overdue' }));
    const revenue = await loader.getHarness(WrStatisticHarness.with({ label: 'Revenue' }));

    expect([await overdue.isPressed(), await revenue.isPressed()]).toEqual([false, false]);

    await overdue.toggle();
    expect(await overdue.isPressed()).toBe(true);
    expect(fixture.componentInstance.pressed()).toBe(true);

    await expect(revenue.toggle()).rejects.toThrow(/not a toggle/);
  });

  it('takes a static card for a static one, whatever aria-pressed the app set on it', async () => {
    const revenue = await loader.getHarness(WrStatisticHarness.with({ label: 'Revenue' }));
    (fixture.nativeElement as HTMLElement).querySelector('wr-statistic')!.setAttribute('aria-pressed', 'true');

    expect(await revenue.isPressed()).toBe(false);
    await expect(revenue.toggle()).rejects.toThrow(/not a toggle/);
  });

  it('narrows by label', async () => {
    expect((await loader.getAllHarnesses(WrStatisticHarness.with({ label: 'Revenue' }))).length).toBe(1);
    expect((await loader.getAllHarnesses(WrStatisticHarness.with({ label: /Churn/ }))).length).toBe(0);
  });
});
