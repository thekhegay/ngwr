import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { Router, RouterOutlet, provideRouter } from '@angular/router';

import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';
import { WrSegmentedHarness } from 'ngwr/segmented/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrSegmentedRouting } from './segmented-routing';

@Component({ template: 'Routed page' })
class Page {}

@Component({
  imports: [RouterOutlet, WrSegmented, WrSegmentedRouting],
  template: `
    <wr-segmented wrSegmentedRouting ariaLabel="Section" [options]="options()" [disabled]="disabled()" />
    <router-outlet />
  `,
})
class RoutedHost {
  readonly disabled = signal(false);
  readonly options = signal<readonly WrSegmentedOption<string>[]>([
    { value: 'people', label: 'People', url: ['/people'] },
    { value: 'groups', label: 'Groups', url: ['/people', 'groups'] },
    { value: 'locked', label: 'Locked', url: ['/locked'], disabled: true },
  ]);
}

@Component({ imports: [WrSegmented], template: '<wr-segmented [options]="options" />' })
class BareHost {
  readonly options = [{ value: 'a', label: 'A', url: ['/a'] }];
}

describe('WrSegmentedRouting', () => {
  let fixture: ComponentFixture<RoutedHost>;
  let router: Router;

  const links = (): HTMLAnchorElement[] =>
    Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLAnchorElement>('a.wr-segmented__option'));
  const current = (): (string | null)[] => links().map(link => link.getAttribute('aria-current'));
  const go = async (url: string): Promise<void> => {
    await router.navigateByUrl(url);
    await fixture.whenStable();
  };

  beforeEach(async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'people', component: Page },
          { path: 'people/groups', component: Page },
          { path: 'elsewhere', component: Page },
        ]),
      ],
    });
    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(RoutedHost);
    await go('/people');
  });

  afterEach(() => fixture.destroy());

  it('draws links, with an href each and no pressed state', () => {
    expect(links().map(link => link.getAttribute('href'))).toEqual(['/people', '/people/groups', null]);
    expect(links().some(link => link.hasAttribute('aria-pressed'))).toBe(false);
  });

  it('selects by route, the longest match first', async () => {
    expect(current()).toEqual(['page', null, null]);

    await go('/people/groups');
    expect(current()).toEqual([null, 'page', null]);
    expect(links()[1].classList).toContain('wr-segmented__option--selected');

    await go('/elsewhere');
    expect(current()).toEqual([null, null, null]);
    expect((fixture.nativeElement as HTMLElement).querySelector('wr-segmented')!.classList).toContain(
      'wr-segmented--unselected'
    );
  });

  it('navigates on a plain click and leaves a modified one to the browser', async () => {
    const meta = new MouseEvent('click', { bubbles: true, cancelable: true, metaKey: true });
    // jsdom would follow the link itself.
    const stop = (event: Event): void => event.preventDefault();
    document.addEventListener('click', stop);
    links()[1].dispatchEvent(meta);
    document.removeEventListener('click', stop);
    await fixture.whenStable();
    expect(router.url).toBe('/people');

    links()[1].click();
    await fixture.whenStable();
    expect(router.url).toBe('/people/groups');
  });

  it('marks a disabled link and goes nowhere from it', async () => {
    links()[2].click();
    await fixture.whenStable();

    expect(links()[2].getAttribute('role')).toBe('link');
    expect(links()[2].getAttribute('aria-disabled')).toBe('true');
    expect(router.url).toBe('/people');

    fixture.componentInstance.disabled.set(true);
    await fixture.whenStable();
    expect(links().map(link => link.getAttribute('href'))).toEqual([null, null, null]);
  });

  it('is read through the harness', async () => {
    const segmented = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrSegmentedHarness);
    const [people, groups, locked] = await segmented.getOptions();

    expect(await people.isLink()).toBe(true);
    expect(await groups.getHref()).toBe('/people/groups');
    expect(await locked.isDisabled()).toBe(true);
    await segmented.select({ label: 'Groups' });
    expect(await segmented.getSelectedLabel()).toBe('Groups');
  });

  it('throws without the adapter', () => {
    const bare = TestBed.createComponent(BareHost);

    expect(() => bare.detectChanges()).toThrow(/no routing adapter/);
    bare.destroy();
  });
});
