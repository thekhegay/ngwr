import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrSkeleton } from 'ngwr/skeleton';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSkeletonHarness } from './wr-skeleton-harness';

@Component({
  imports: [WrSkeleton],
  template: `
    @if (loading()) {
      <wr-skeleton />
      <wr-skeleton [lines]="3" [animated]="false" />
    } @else {
      <p>Loaded</p>
    }
  `,
})
class Host {
  readonly loading = signal(true);
}

describe('WrSkeletonHarness', () => {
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

  it('says whether a placeholder is there, and how many', async () => {
    expect(await loader.hasHarness(WrSkeletonHarness)).toBe(true);
    expect(await loader.getAllHarnesses(WrSkeletonHarness)).toHaveLength(2);

    fixture.componentInstance.loading.set(false);
    expect(await loader.hasHarness(WrSkeletonHarness)).toBe(false);
  });

  it('reads the shimmer, the lines and the busy state of each', async () => {
    const [block, paragraph] = await loader.getAllHarnesses(WrSkeletonHarness);

    expect([await block.isAnimated(), await block.getLineCount(), await block.isBusy()]).toEqual([true, 0, true]);
    expect([await paragraph.isAnimated(), await paragraph.getLineCount(), await paragraph.isBusy()]).toEqual([
      false,
      3,
      true,
    ]);
  });

  it('filters by the shimmer', async () => {
    const still = await loader.getAllHarnesses(WrSkeletonHarness.with({ animated: false }));
    expect(still).toHaveLength(1);
    expect(await still[0].getLineCount()).toBe(3);
    expect(await loader.getAllHarnesses(WrSkeletonHarness.with({ animated: true }))).toHaveLength(1);
  });
});
