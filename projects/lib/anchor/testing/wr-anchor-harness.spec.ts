import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrAnchor, type WrAnchorLink } from 'ngwr/anchor';
import { WrScroll } from 'ngwr/scroll';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrAnchorHarness } from './wr-anchor-harness';

@Component({
  imports: [WrAnchor],
  template: `
    <wr-anchor [links]="links" />
    <wr-anchor [links]="side" ariaLabel="Related" />
    <h2 id="intro">Introduction</h2>
    <h2 id="usage">Usage</h2>
    <h3 id="basic">Basic</h3>
  `,
})
class Host {
  readonly links: readonly WrAnchorLink[] = [
    { id: 'intro', label: 'Introduction' },
    { id: 'usage', label: 'Usage', children: [{ id: 'basic', label: 'Basic' }] },
  ];
  readonly side: readonly WrAnchorLink[] = [{ id: 'elsewhere', label: 'Elsewhere' }];
}

/** Used exactly as a consumer would: through the loader, with no internals touched. */
describe('WrAnchorHarness', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;
  let loader: ReturnType<typeof TestbedHarnessEnvironment.loader>;
  const scroll = { to: vi.fn(), toTop: vi.fn() };

  beforeEach(() => {
    scroll.to.mockClear();
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [{ provide: WrScroll, useValue: scroll }] });
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    loader = TestbedHarnessEnvironment.loader(fixture);
  });

  afterEach(() => fixture.destroy());

  it('finds an anchor by its name and reads its links, nested ones included', async () => {
    const [toc, related] = await loader.getAllHarnesses(WrAnchorHarness);

    expect(await toc.getLabel()).toBe('Table of contents');
    expect(await toc.getLinkLabels()).toEqual(['Introduction', 'Usage', 'Basic']);
    expect(await toc.getTargetId('Basic')).toBe('basic');

    expect(await related.getLinkLabels()).toEqual(['Elsewhere']);
    const byName = await loader.getHarness(WrAnchorHarness.with({ label: 'Related' }));
    expect(await byName.getLinkLabels()).toEqual(['Elsewhere']);
  });

  it('clicks a link, which scrolls to its section and makes it the active one', async () => {
    const toc = await loader.getHarness(WrAnchorHarness.with({ label: /contents/ }));

    await toc.clickLink('Usage');
    expect(scroll.to).toHaveBeenCalledWith('#usage', expect.anything());
    expect(await toc.getActiveLabel()).toBe('Usage');

    await toc.clickLink(/^Bas/);
    expect(await toc.getActiveLabel()).toBe('Basic');
  });

  it('reports no active link for an anchor whose sections are not on the page', async () => {
    const related = await loader.getHarness(WrAnchorHarness.with({ label: 'Related' }));

    expect(await related.getActiveLabel()).toBeNull();
  });

  it('names the links there are when none matches', async () => {
    const toc = await loader.getHarness(WrAnchorHarness.with({ label: /contents/ }));

    await expect(toc.clickLink('Pricing')).rejects.toThrow(/This anchor offers: Introduction, Usage, Basic/);
  });
});
