import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrButton } from 'ngwr/button';
import { WrResult, WrResult404, type WrResultType } from 'ngwr/result';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrResultHarness } from './wr-result-harness';

@Component({
  imports: [WrResult, WrResult404, WrButton],
  template: `
    <wr-result [type]="type()" [title]="title()" [description]="description()">
      <button wr-btn wrResultExtra type="button" (click)="clicks.push('continue')">Continue</button>
      <a wrResultExtra href="#orders" (click)="$event.preventDefault(); clicks.push('orders')">View orders</a>
    </wr-result>
    <wr-result-404 />
  `,
})
class Host {
  readonly type = signal<WrResultType>('success');
  readonly title = signal('Submitted!');
  readonly description = signal('We will be in touch.');
  readonly clicks: string[] = [];
}

describe('WrResultHarness', () => {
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

  it('reads the variant, the headline and the description', async () => {
    const result = await loader.getHarness(WrResultHarness);

    expect([await result.getType(), await result.getTitle(), await result.getDescription()]).toEqual([
      'success',
      'Submitted!',
      'We will be in touch.',
    ]);

    fixture.componentInstance.type.set('empty');
    fixture.componentInstance.title.set('');
    fixture.componentInstance.description.set('');
    await fixture.whenStable();

    expect([await result.getType(), await result.getTitle(), await result.getDescription()]).toEqual([
      'empty',
      null,
      null,
    ]);
  });

  it('refuses to name a variant the host does not carry', async () => {
    const result = await loader.getHarness(WrResultHarness);
    (fixture.nativeElement as HTMLElement).querySelector('wr-result')!.classList.remove('wr-result--success');

    await expect(result.getType()).rejects.toThrow(/no wr-result--<type> modifier/);
  });

  it('reads a preset through the result it renders', async () => {
    const [, notFound] = await loader.getAllHarnesses(WrResultHarness);

    expect([await notFound.getType(), await notFound.getTitle(), await notFound.getDescription()]).toEqual([
      'warning',
      '404',
      'Sorry, the page you visited does not exist.',
    ]);
    expect(await notFound.getActionLabels()).toEqual([]);
  });

  it('lists the actions and clicks one by its text', async () => {
    const result = await loader.getHarness(WrResultHarness);

    expect(await result.getActionLabels()).toEqual(['Continue', 'View orders']);

    await result.clickAction('View orders');
    await result.clickAction('Continue');

    expect(fixture.componentInstance.clicks).toEqual(['orders', 'continue']);
  });

  it('refuses an action that is not there, and names the ones that are', async () => {
    const [result, notFound] = await loader.getAllHarnesses(WrResultHarness);

    await expect(result.clickAction('Retry')).rejects.toThrow(/no action reads "Retry".*Continue, View orders/);
    await expect(notFound.clickAction('Retry')).rejects.toThrow(/has no actions/);
  });

  it('narrows by title and type', async () => {
    expect(await (await loader.getHarness(WrResultHarness.with({ title: /^404/ }))).getType()).toBe('warning');
    expect(await (await loader.getHarness(WrResultHarness.with({ type: 'success' }))).getTitle()).toBe('Submitted!');
  });
});
