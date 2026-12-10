import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { WrEmpty } from 'ngwr/empty';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrEmptyHarness } from './wr-empty-harness';

@Component({
  imports: [WrEmpty, WrButton],
  template: `
    <wr-empty [title]="title()" [icon]="icon()">
      Try a different query.
      <ng-container wrEmptyActions>
        <wr-btn (click)="clicks.push('reset')">Reset filters</wr-btn>
        <a href="#docs" (click)="$event.preventDefault(); clicks.push('docs')">Read the docs</a>
      </ng-container>
    </wr-empty>
    <wr-empty />
  `,
})
class Host {
  readonly title = signal<string | null>('No results');
  readonly icon = signal(true);
  readonly clicks: string[] = [];
}

describe('WrEmptyHarness', () => {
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

  it('reads the headline and the description', async () => {
    const empty = await loader.getHarness(WrEmptyHarness);

    expect(await empty.getTitle()).toBe('No results');
    expect(await empty.getDescription()).toBe('Try a different query.');
  });

  it('falls back to the catalog headline, and answers null for no description', async () => {
    const [first, bare] = await loader.getAllHarnesses(WrEmptyHarness);

    expect(await bare.getTitle()).toBe('No data');
    expect(await bare.getDescription()).toBeNull();

    fixture.componentInstance.title.set(null);
    await fixture.whenStable();

    expect(await first.getTitle()).toBe('No data');
  });

  it('lists the actions and clicks one by its text', async () => {
    const [empty, bare] = await loader.getAllHarnesses(WrEmptyHarness);

    expect(await empty.getActionLabels()).toEqual(['Reset filters', 'Read the docs']);
    expect(await bare.getActionLabels()).toEqual([]);

    await empty.clickAction('Read the docs');
    await empty.clickAction('Reset filters');

    expect(fixture.componentInstance.clicks).toEqual(['docs', 'reset']);
  });

  it('refuses an action that is not there, and names the ones that are', async () => {
    const [empty, bare] = await loader.getAllHarnesses(WrEmptyHarness);

    await expect(empty.clickAction('Retry')).rejects.toThrow(/no action reads "Retry".*Reset filters, Read the docs/);
    await expect(bare.clickAction('Retry')).rejects.toThrow(/has no actions/);
  });

  it('reports the icon', async () => {
    const empty = await loader.getHarness(WrEmptyHarness);
    expect(await empty.hasIcon()).toBe(true);

    fixture.componentInstance.icon.set(false);
    await fixture.whenStable();

    expect(await empty.hasIcon()).toBe(false);
  });

  it('narrows by title', async () => {
    expect((await loader.getAllHarnesses(WrEmptyHarness.with({ title: 'No data' }))).length).toBe(1);
    expect((await loader.getAllHarnesses(WrEmptyHarness.with({ title: /^No/ }))).length).toBe(2);
  });
});
