import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrBackTop } from 'ngwr/back-top';
import { WrScroll } from 'ngwr/scroll';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrBackTopHarness } from './wr-back-top-harness';

@Component({
  imports: [WrBackTop],
  template: `<wr-back-top [offset]="80" />`,
})
class Host {}

describe('WrBackTopHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;
  let scroll: { to: ReturnType<typeof vi.fn>; toTop: ReturnType<typeof vi.fn> };

  const scrollTo = async (y: number): Promise<void> => {
    Object.defineProperty(window, 'scrollY', { value: y, configurable: true });
    window.dispatchEvent(new Event('scroll'));
    await fixture.whenStable();
  };

  beforeEach(() => {
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
    scroll = { to: vi.fn(), toTop: vi.fn() };
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: WrScroll, useValue: scroll }] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => {
    fixture.destroy();
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('follows the page past the threshold and back', async () => {
    const backTop = await loader.getHarness(WrBackTopHarness);
    expect(await backTop.isVisible()).toBe(false);

    await scrollTo(401);
    expect(await backTop.isVisible()).toBe(true);

    await scrollTo(0);
    expect(await backTop.isVisible()).toBe(false);
  });

  it('does not call a button shown while it is still inert', async () => {
    const backTop = await loader.getHarness(WrBackTopHarness);
    await scrollTo(401);

    (fixture.nativeElement as HTMLElement).querySelector('wr-back-top')!.setAttribute('inert', '');

    expect(await backTop.isVisible()).toBe(false);
  });

  it('reads the accessible name', async () => {
    expect(await (await loader.getHarness(WrBackTopHarness)).getLabel()).toBe('Back to top');
  });

  it('clicks a shown button, and refuses a hidden one', async () => {
    const backTop = await loader.getHarness(WrBackTopHarness);

    await expect(backTop.click()).rejects.toThrow(/the button is hidden/);
    expect(scroll.toTop).not.toHaveBeenCalled();

    await scrollTo(401);
    await backTop.click();

    expect(scroll.toTop).toHaveBeenCalledWith({ offset: 80 });
  });

  it('narrows by visible', async () => {
    expect((await loader.getAllHarnesses(WrBackTopHarness.with({ visible: true }))).length).toBe(0);
    expect((await loader.getAllHarnesses(WrBackTopHarness.with({ visible: false }))).length).toBe(1);
  });
});
