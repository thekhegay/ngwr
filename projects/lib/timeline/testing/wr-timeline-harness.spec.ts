import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrTimeline, WrTimelineItem } from 'ngwr/timeline';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrTimelineHarness } from './wr-timeline-harness';
import { WrTimelineItemHarness } from './wr-timeline-item-harness';

@Component({
  imports: [WrTimeline, WrTimelineItem],
  template: `
    <wr-timeline>
      <wr-timeline-item title="Ordered" time="10 May">Order 1042</wr-timeline-item>
      <wr-timeline-item title="Paid" time="10 May" color="success">Card ending 4242</wr-timeline-item>
      <wr-timeline-item [title]="last()" color="neutral">Tracking number 1Z999</wr-timeline-item>
    </wr-timeline>
    <wr-timeline orientation="horizontal">
      <wr-timeline-item title="Draft" />
      <wr-timeline-item>No title here</wr-timeline-item>
    </wr-timeline>
  `,
})
class Host {
  readonly last = signal('Shipped');
}

describe('WrTimelineHarness', () => {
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

  it('lists the titles of its own items only', async () => {
    const [history, steps] = await loader.getAllHarnesses(WrTimelineHarness);

    expect(await history.getItemTitles()).toEqual(['Ordered', 'Paid', 'Shipped']);
    expect(await steps.getItemTitles()).toEqual(['Draft', null]);

    fixture.componentInstance.last.set('Delivered');
    expect(await history.getItemTitles()).toEqual(['Ordered', 'Paid', 'Delivered']);
  });

  it('reads the orientation', async () => {
    const [history, steps] = await loader.getAllHarnesses(WrTimelineHarness);
    expect([await history.getOrientation(), await steps.getOrientation()]).toEqual(['vertical', 'horizontal']);
  });

  it('finds a timeline by an item it holds', async () => {
    const steps = await loader.getHarness(WrTimelineHarness.with({ itemTitle: 'Draft' }));
    expect(await steps.getOrientation()).toBe('horizontal');
    expect(await loader.getAllHarnesses(WrTimelineHarness.with({ itemTitle: /^Paid$/ }))).toHaveLength(1);
    expect(await loader.getAllHarnesses(WrTimelineHarness.with({ itemTitle: 'Refunded' }))).toHaveLength(0);
  });

  it('reads the time, title, body and tint of an item', async () => {
    const paid = await loader.getHarness(WrTimelineItemHarness.with({ title: 'Paid' }));

    expect([await paid.getTitle(), await paid.getTime(), await paid.getText(), await paid.getColor()]).toEqual([
      'Paid',
      '10 May',
      'Card ending 4242',
      'success',
    ]);
  });

  it('answers null for a time or a title the item does not have', async () => {
    const shipped = await loader.getHarness(WrTimelineItemHarness.with({ title: 'Shipped' }));
    expect([await shipped.getTime(), await shipped.getColor()]).toEqual([null, 'neutral']);

    const untitled = await loader.getHarness(WrTimelineItemHarness.with({ text: 'No title here' }));
    expect([await untitled.getTitle(), await untitled.getColor()]).toEqual([null, 'primary']);
  });

  it('narrows the items of a timeline by text', async () => {
    const history = await loader.getHarness(WrTimelineHarness.with({ itemTitle: 'Ordered' }));
    const tracked = await history.getItems({ text: /Tracking/ });

    expect(tracked).toHaveLength(1);
    expect(await tracked[0].getTitle()).toBe('Shipped');
  });
});
