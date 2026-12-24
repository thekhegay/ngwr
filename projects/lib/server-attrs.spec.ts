/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import {
  ApplicationRef,
  Component,
  type ComponentRef,
  createComponent,
  Directive,
  ElementRef,
  EnvironmentInjector,
  inject,
  PLATFORM_ID,
  type Type,
} from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { WrTag } from 'ngwr/badge';
import { WrButton } from 'ngwr/button';
import { WrDivider } from 'ngwr/divider';
import { WrInput } from 'ngwr/input';
import { WrStatistic } from 'ngwr/statistic';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * A server render leaves the component's own attributes on the element the
 * browser hydrates. Each case renders on the server, then builds the component
 * again on a copy of that element.
 */
interface Render {
  readonly inputs?: Record<string, unknown>;
  readonly text?: string;
}

async function render<T>(
  component: Type<T>,
  host: HTMLElement,
  platform: string,
  options: Render
): Promise<ComponentRef<T>> {
  TestBed.resetTestingModule();
  TestBed.configureTestingModule({ providers: [{ provide: PLATFORM_ID, useValue: platform }] });
  const app = TestBed.inject(ApplicationRef);
  const ref = createComponent(component, {
    environmentInjector: TestBed.inject(EnvironmentInjector),
    hostElement: host,
    projectableNodes: options.text ? [[document.createTextNode(options.text)]] : [],
  });
  for (const [name, value] of Object.entries(options.inputs ?? {})) ref.setInput(name, value);
  app.attachView(ref.hostView);
  app.tick();
  await app.whenStable();
  return ref;
}

async function hydrate<T>(
  component: Type<T>,
  tag: string,
  server: Render,
  browser: Render
): Promise<{ el: HTMLElement; ref: ComponentRef<T> }> {
  const serverHost = document.createElement(tag);
  document.body.append(serverHost);
  await render(component, serverHost, 'server', server);
  const html = serverHost.cloneNode(false) as HTMLElement;
  serverHost.remove();

  document.body.append(html);
  const ref = await render(component, html, 'browser', browser);
  return { el: html, ref };
}

describe('attributes the server wrote', () => {
  afterEach(() => (document.body.innerHTML = ''));

  it('lets a divider follow its text', async () => {
    const { el } = await hydrate(WrDivider, 'wr-divider', { text: 'or' }, { text: 'или' });

    expect(el.getAttribute('aria-label')).toBe('или');
    expect(el.hasAttribute('data-wr-ssr')).toBe(false);
  });

  it('takes a disabled card out of the Tab order, rendered enabled on the server', async () => {
    const { el, ref } = await hydrate(
      WrStatistic,
      'wr-statistic',
      { inputs: { pressed: false } },
      { inputs: { pressed: false } }
    );
    expect(el.getAttribute('tabindex')).toBe('0');

    ref.setInput('disabled', true);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(el.hasAttribute('tabindex')).toBe(false);
  });

  it('announces a card as enabled that the server rendered disabled', async () => {
    const { el } = await hydrate(
      WrStatistic,
      'wr-statistic',
      { inputs: { pressed: false, disabled: true } },
      { inputs: { pressed: false } }
    );

    expect(el.hasAttribute('aria-disabled')).toBe(false);
    expect(el.getAttribute('tabindex')).toBe('0');
    expect(el.getAttribute('role')).toBe('button');
  });

  it('announces a tag as enabled that the server rendered loading', async () => {
    const { el } = await hydrate(
      WrTag,
      'wr-tag',
      { inputs: { selected: true, loading: true } },
      { inputs: { selected: true } }
    );

    expect(el.hasAttribute('aria-disabled')).toBe(false);
    expect(el.getAttribute('aria-pressed')).toBe('true');
  });

  it('drops the role of a tag that is no toggle in the browser', async () => {
    const { el } = await hydrate(WrTag, 'wr-tag', { inputs: { selected: true } }, {});

    for (const name of ['role', 'tabindex', 'aria-pressed', 'data-wr-ssr']) {
      expect(el.hasAttribute(name), name).toBe(false);
    }
  });

  it('drops aria-pressed from a button that is no toggle in the browser', async () => {
    const { el, ref } = await hydrate(WrButton, 'wr-btn', { inputs: { pressed: true } }, { inputs: { pressed: true } });
    expect(el.getAttribute('aria-pressed')).toBe('true');

    ref.setInput('pressed', undefined);
    await TestBed.inject(ApplicationRef).whenStable();

    expect(el.hasAttribute('aria-pressed')).toBe(false);
  });

  it('marks nothing in an app with no server', async () => {
    const host = document.createElement('wr-statistic');
    document.body.append(host);
    await render(WrStatistic, host, 'browser', { inputs: { pressed: false } });

    expect(host.hasAttribute('data-wr-ssr')).toBe(false);
  });
});

describe('a server-written aria-required on [wrInput]', () => {
  @Directive({ selector: '[wrServerWrote]' })
  class ServerWrote {
    constructor() {
      (inject(ElementRef).nativeElement as HTMLElement).setAttribute('aria-required', 'true');
    }
  }

  @Component({
    imports: [ServerWrote, WrInput],
    template: '<input wrServerWrote wrInput />',
  })
  class Host {}

  it('is not taken for a hand-written one', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const input = (fixture.nativeElement as HTMLElement).querySelector('input')!;

    // No field requires it, so the input drops what only the server had said.
    expect(input.getAttribute('aria-required')).toBeNull();
  });
});
