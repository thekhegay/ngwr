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
import { afterEach, describe, expect, it, vi } from 'vitest';

import { WrSelectHarness } from './testing';

const range = (n: number): string[] => Array.from({ length: n }, (_, i) => `Option ${i + 1}`);

@Component({
  imports: [WrSelect],
  template: `
    <wr-select [options]="options()" [loading]="loading()" [virtualScroll]="virtual" (scrollEnd)="ends = ends + 1" />
  `,
})
class Host {
  virtual = false;
  ends = 0;
  readonly options = signal(range(20));
  readonly loading = signal(false);
}

/** A 100px panel over 20px rows, which jsdom would not lay out. */
function layOut(): void {
  vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(100);
  vi.spyOn(Element.prototype, 'scrollHeight', 'get').mockImplementation(function (this: Element) {
    return this.ownerDocument.querySelectorAll('.wr-select-panel .wr-option').length * 20 + 200;
  });
}

describe('<wr-select> scrollEnd', () => {
  let fixture: ComponentFixture<Host>;

  afterEach(() => {
    fixture.destroy();
    vi.restoreAllMocks();
  });

  async function setup(virtual = false): Promise<{ host: Host; select: WrSelectHarness; list: () => HTMLElement }> {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.virtual = virtual;
    const select = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSelectHarness);
    const selector = virtual ? '.wr-select-panel__vlist' : '.wr-select-panel';
    return { host: fixture.componentInstance, select, list: () => document.querySelector<HTMLElement>(selector)! };
  }

  async function scrollTo(list: HTMLElement, top: number): Promise<void> {
    list.scrollTop = top;
    list.dispatchEvent(new Event('scroll'));
    // The virtual list reads its scroll in the next frame.
    await new Promise(resolve => requestAnimationFrame(resolve));
    await fixture.whenStable();
  }

  it.each([false, true])('fires once near the end, and again for more options (virtual: %s)', async virtual => {
    layOut();
    const { host, select, list } = await setup(virtual);
    await select.open();
    await scrollTo(list(), 0);
    expect(host.ends).toBe(0);

    await scrollTo(list(), 10_000);
    await scrollTo(list(), 10_000);
    expect(host.ends).toBe(1);

    host.options.set(range(40));
    await fixture.whenStable();
    await scrollTo(list(), 10_000);
    expect(host.ends).toBe(2);
  });

  it('fires on open when the options do not fill the panel, and once per new count', async () => {
    const { host, select } = await setup();
    expect(host.ends).toBe(0);

    await select.open();
    await fixture.whenStable();
    expect(host.ends).toBe(1);

    host.options.set(range(25));
    await fixture.whenStable();
    expect(host.ends).toBe(2);
    fixture.detectChanges();
    expect(host.ends).toBe(2);
  });

  it('waits while loading', async () => {
    const { host, select } = await setup();
    host.loading.set(true);
    await select.open();
    await fixture.whenStable();
    expect(host.ends).toBe(0);

    host.loading.set(false);
    await fixture.whenStable();
    expect(host.ends).toBe(1);
  });

  it('starts over after the list is closed', async () => {
    const { host, select } = await setup();
    await select.open();
    await select.close();
    await select.open();
    await fixture.whenStable();

    expect(host.ends).toBe(2);
  });

  it('is driven by the harness', async () => {
    layOut();
    const { host, select, list } = await setup();
    await select.open();
    // jsdom scrolls nothing for End: stand in for what the browser does.
    Object.defineProperty(list(), 'scrollTop', { value: 10_000, writable: true });
    await select.scrollToEnd();

    expect(host.ends).toBe(1);
  });
});
