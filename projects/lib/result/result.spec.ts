import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrResult403, WrResult404, WrResult500 } from './presets';
import { WrResult } from './result';
import type { WrResultType } from './types';

@Component({
  imports: [WrResult],
  template: `
    <wr-result [type]="type()" [title]="title()" [description]="description()">
      <button type="button" wrResultExtra class="cta">Continue</button>
    </wr-result>
  `,
})
class Host {
  readonly type = signal<WrResultType>('info');
  readonly title = signal('Submitted!');
  readonly description = signal("We'll be in touch.");
}

/**
 * Five types, five illustrations, one of which is the `@default` branch — so the
 * test walks all five rather than trusting the switch. The heading level is part of
 * the contract too: an `<h2>` is what the page outline gets.
 */
describe('WrResult', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const root = (): HTMLElement => fixture.nativeElement as HTMLElement;
  const host = (): HTMLElement => root().querySelector<HTMLElement>('wr-result')!;
  const icon = (): HTMLElement => root().querySelector<HTMLElement>('.wr-result__icon')!;

  beforeEach(() => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the title as a heading and the description as a paragraph', () => {
    const title = root().querySelector('.wr-result__title')!;
    expect(title.tagName).toBe('H2');
    expect(title.textContent.trim()).toBe('Submitted!');
    expect(root().querySelector('.wr-result__description')!.tagName).toBe('P');
  });

  it('drops the title and the description when they are empty', () => {
    fixture.componentInstance.title.set('');
    fixture.componentInstance.description.set('');
    fixture.detectChanges();

    expect(root().querySelector('.wr-result__title')).toBeNull();
    expect(root().querySelector('.wr-result__description')).toBeNull();
  });

  it('carries the type as a modifier and draws an illustration for each', () => {
    for (const type of ['success', 'warning', 'danger', 'info', 'empty'] as const) {
      fixture.componentInstance.type.set(type);
      fixture.detectChanges();

      expect(host().className, type).toBe(`wr-result wr-result--${type}`);
      expect(icon().querySelector('svg'), type).not.toBeNull();
    }
  });

  it('sets every status glyph in the same tinted circle', () => {
    const disc = (): string | undefined => icon().querySelector('circle')?.outerHTML;
    fixture.componentInstance.type.set('success');
    fixture.detectChanges();
    const shared = disc();

    expect(shared).toContain('r="28"');
    expect(shared).toContain('opacity="0.12"');
    for (const type of ['warning', 'danger', 'info'] as const) {
      fixture.componentInstance.type.set(type);
      fixture.detectChanges();
      expect(disc(), type).toBe(shared);
    }
  });

  it('draws warning as an outline triangle, so its shape differs from info', () => {
    const glyph = (): SVGPathElement => icon().querySelector<SVGPathElement>('path')!;
    fixture.componentInstance.type.set('info');
    fixture.detectChanges();
    const info = glyph().getAttribute('d')!;
    fixture.componentInstance.type.set('warning');
    fixture.detectChanges();

    expect(glyph().getAttribute('fill')).toBe('none');
    expect(glyph().getAttribute('stroke')).toBe('currentColor');
    // A closed three-point outline, then the mark inside it.
    expect(glyph().getAttribute('d')).toMatch(/^M[\d. ]+L[\d. ]+L[\d. ]+Z M/);
    expect(info).not.toContain('Z');
  });

  it('keeps the illustration out of the accessible tree', () => {
    // It is decoration for the title, which carries the meaning.
    expect(icon().getAttribute('aria-hidden')).toBe('true');
  });

  it('projects the action row into its own slot', () => {
    expect(root().querySelector('.wr-result__extra')!.querySelector('.cta')).not.toBeNull();
  });
});

describe('the presets', () => {
  /**
   * The `@example` on each preset shows a `[wrResultExtra]` button inside it,
   * and until this spec existed that example did not work.
   *
   * `<wr-result>` projects only `select="[wrResultExtra]"`, and the presets
   * wrapped a BARE `<ng-content />`. The outer component matches its selector
   * against the nodes in the intermediate TEMPLATE, and an `<ng-content>`
   * element does not carry the attribute — so the button was dropped silently,
   * with no error anywhere. `ngProjectAs` is what tells the outer slot what the
   * pass-through stands for.
   *
   * Three separate hosts rather than one parameterised template, because a
   * component's `template` has to be a literal.
   */
  it('passes [wrResultExtra] through wr-result-404', () => {
    expectProjected(Host404);
  });

  it('passes [wrResultExtra] through wr-result-403', () => {
    expectProjected(Host403);
  });

  it('passes [wrResultExtra] through wr-result-500', () => {
    expectProjected(Host500);
  });

  /**
   * `title` is an input, and a STATIC attribute that feeds an input is also
   * written onto the host, where the browser draws it as a native tooltip over
   * the whole component. A bound `[title]` never did, so the two spellings
   * differed for no visible reason.
   */
  it('keeps a static title off the wr-result-404 host', () => {
    expectTitleOnHeadingOnly(Title404, 'wr-result-404');
  });

  it('keeps a static title off the wr-result-403 host', () => {
    expectTitleOnHeadingOnly(Title403, 'wr-result-403');
  });

  it('keeps a static title off the wr-result-500 host', () => {
    expectTitleOnHeadingOnly(Title500, 'wr-result-500');
  });
});

function expectProjected(host: new (...args: never[]) => unknown): void {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();

  expect((fixture.nativeElement as HTMLElement).querySelector('#extra')).not.toBeNull();
}

function expectTitleOnHeadingOnly(host: new (...args: never[]) => unknown, selector: string): void {
  const fixture = TestBed.createComponent(host);
  fixture.detectChanges();
  const root = fixture.nativeElement as HTMLElement;

  expect(root.querySelector(selector)!.hasAttribute('title')).toBe(false);
  // Nor anywhere inside it: the inner `<wr-result>` would draw the same tooltip.
  expect(root.querySelector('[title]')).toBeNull();
  expect(root.querySelector('.wr-result__title')!.textContent.trim()).toBe('Lost?');
}

@Component({ imports: [WrResult404], template: `<wr-result-404 title="Lost?" />` })
class Title404 {}

@Component({ imports: [WrResult403], template: `<wr-result-403 title="Lost?" />` })
class Title403 {}

@Component({ imports: [WrResult500], template: `<wr-result-500 title="Lost?" />` })
class Title500 {}

@Component({
  imports: [WrResult404],
  template: `<wr-result-404><button type="button" wrResultExtra id="extra">Back home</button></wr-result-404>`,
})
class Host404 {}

@Component({
  imports: [WrResult403],
  template: `<wr-result-403><button type="button" wrResultExtra id="extra">Back home</button></wr-result-403>`,
})
class Host403 {}

@Component({
  imports: [WrResult500],
  template: `<wr-result-500><button type="button" wrResultExtra id="extra">Back home</button></wr-result-500>`,
})
class Host500 {}
