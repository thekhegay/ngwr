import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { WrPageHeader } from 'ngwr/page-header';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrPageHeaderHarness } from './wr-page-header-harness';

@Component({
  imports: [WrPageHeader, WrButton],
  template: `
    <wr-page-header [title]="title()" [subtitle]="subtitle()">
      <a wrPageHeaderBreadcrumbs href="#orders">Orders</a>
      <ng-container wrPageHeaderActions>
        <wr-btn (click)="clicks.push('back')">Back</wr-btn>
        <button type="button" (click)="clicks.push('save')">Save</button>
      </ng-container>
      <button wrPageHeaderFilters type="button">Only open</button>
    </wr-page-header>
    <wr-page-header />
  `,
})
class Host {
  readonly title = signal('Order 1042');
  readonly subtitle = signal('Placed 10 May');
  readonly clicks: string[] = [];
}

describe('WrPageHeaderHarness', () => {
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

  it('reads the title and the subtitle, and follows them', async () => {
    const header = await loader.getHarness(WrPageHeaderHarness.with({ title: 'Order 1042' }));
    expect([await header.getTitle(), await header.getSubtitle()]).toEqual(['Order 1042', 'Placed 10 May']);

    fixture.componentInstance.subtitle.set('');
    expect(await header.getSubtitle()).toBeNull();
  });

  it('answers null for a header with neither, and no title filter matches it', async () => {
    const [, bare] = await loader.getAllHarnesses(WrPageHeaderHarness);

    expect([await bare.getTitle(), await bare.getSubtitle(), await bare.getActionLabels()]).toEqual([null, null, []]);
    expect(await loader.getAllHarnesses(WrPageHeaderHarness.with({ title: /./ }))).toHaveLength(1);
  });

  it('lists the actions slot only, not the links and buttons of other slots', async () => {
    const header = await loader.getHarness(WrPageHeaderHarness.with({ title: /^Order/ }));
    expect(await header.getActionLabels()).toEqual(['Back', 'Save']);
  });

  it('clicks an action by its text', async () => {
    const header = await loader.getHarness(WrPageHeaderHarness.with({ title: /^Order/ }));

    await header.clickAction('Back');
    await header.clickAction('Save');
    expect(fixture.componentInstance.clicks).toEqual(['back', 'save']);
  });

  it('throws for an action that is not there, naming the ones that are', async () => {
    const [header, bare] = await loader.getAllHarnesses(WrPageHeaderHarness);

    await expect(header.clickAction('Delete')).rejects.toThrow(/no action reads "Delete".*has: Back, Save/);
    await expect(bare.clickAction('Back')).rejects.toThrow(/has no actions/);
  });
});
