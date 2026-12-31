/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, type ElementRef, Injector, inject, signal, viewChild } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrCollapse } from 'ngwr/collapse';
import { WrInput } from 'ngwr/input';
import { WrStep, WrStepper } from 'ngwr/stepper';
import { WrTab, WrTabs } from 'ngwr/tabs';
import { wrFocusFirstInvalid } from 'ngwr/utils';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

@Component({
  imports: [WrCollapse, WrInput, WrTabs, WrTab, WrStepper, WrStep],
  template: `
    <div #root>
      <wr-tabs keepMounted [(active)]="tab">
        <wr-tab key="one" title="One"><input id="visited" wrInput /></wr-tab>
        <wr-tab key="two" title="Two">
          <wr-collapse title="Outer" [(open)]="outer" [disabled]="locked()">
            <wr-collapse title="Inner" [(open)]="inner">
              <input id="deep" wrInput aria-invalid="true" />
            </wr-collapse>
          </wr-collapse>
        </wr-tab>
      </wr-tabs>
      <wr-stepper [(active)]="step" [linear]="linear()">
        <wr-step label="A" />
        <wr-step label="B"><input id="late" wrInput aria-invalid="true" /></wr-step>
      </wr-stepper>
    </div>
  `,
})
class Host {
  readonly injector = inject(Injector);
  readonly root = viewChild.required<ElementRef<HTMLElement>>('root');
  readonly tab = signal('two');
  readonly outer = signal(false);
  readonly inner = signal(false);
  readonly locked = signal(false);
  readonly step = signal(0);
  readonly linear = signal(false);

  find(reveal?: boolean): Promise<boolean> {
    return wrFocusFirstInvalid(this.root().nativeElement, { injector: this.injector, scroll: false, reveal });
  }
}

describe('wrFocusFirstInvalid with reveal', () => {
  let fixture: ComponentFixture<Host>;
  let host: Host;

  beforeEach(async () => {
    // jsdom lays nothing out: a box for everything not under `hidden` or an idle step.
    vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
      const hidden = this.closest('[hidden], .wr-step:not(.wr-step--active)');
      return (hidden ? [] : [{}]) as unknown as DOMRectList;
    });
    fixture = TestBed.createComponent(Host);
    host = fixture.componentInstance;
    document.body.appendChild(fixture.nativeElement as Node);
    await fixture.whenStable();
    // Visit the second tab, so it is kept, then leave it.
    host.tab.set('one');
    await fixture.whenStable();
  });

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    fixture.destroy();
    vi.restoreAllMocks();
  });

  it('opens nothing without it', async () => {
    expect(await host.find()).toBe(false);
    expect([host.tab(), host.outer(), host.inner(), host.step()]).toEqual(['one', false, false, 0]);
  });

  it('opens the tab and both sections around the first invalid field, then focuses it', async () => {
    expect(await host.find(true)).toBe(true);

    expect([host.tab(), host.outer(), host.inner()]).toEqual(['two', true, true]);
    expect(document.activeElement?.id).toBe('deep');
    expect(host.step()).toBe(0);
  });

  it('passes over a disabled section to the next field, opening its step', async () => {
    host.locked.set(true);
    await fixture.whenStable();

    expect(await host.find(true)).toBe(true);
    expect(host.step()).toBe(1);
    expect(document.activeElement?.id).toBe('late');
  });

  it('does not jump a linear stepper', async () => {
    host.locked.set(true);
    host.linear.set(true);
    await fixture.whenStable();

    // Step A is not completed until the stepper is past it, so B stays locked.
    expect(await host.find(true)).toBe(false);
    expect(host.step()).toBe(0);
  });
});
