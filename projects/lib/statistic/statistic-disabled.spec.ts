import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WrStatistic } from './statistic';
import { WrStatisticHarness } from './testing';

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic
      label="Overdue"
      [value]="7"
      [animate]="false"
      [disabled]="disabled()"
      [controlled]="controlled()"
      [(pressed)]="pressed"
      (pressedRequest)="requests.push($event)"
    />
  `,
})
class Host {
  readonly pressed = signal<boolean | undefined>(false);
  readonly disabled = signal(true);
  readonly controlled = signal(false);
  readonly requests: boolean[] = [];
}

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic
      label="Open"
      [value]="4"
      [animate]="false"
      [attr.tabindex]="'-1'"
      [attr.aria-disabled]="'false'"
      [pressed]="pressed()"
      [disabled]="disabled()"
    />
  `,
})
class OwnAttrsHost {
  readonly pressed = signal<boolean | undefined>(false);
  readonly disabled = signal(false);
}

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic
      label="Open"
      [value]="4"
      [animate]="false"
      [attr.aria-disabled]="aria()"
      [pressed]="false"
      [disabled]="disabled()"
    />
  `,
})
class BoundAriaHost {
  readonly aria = signal('false');
  readonly disabled = signal(false);
}

@Component({
  imports: [WrStatistic],
  template: `<wr-statistic label="Bare" [value]="1" [animate]="false" [pressed]="false" disabled />`,
})
class BareHost {}

function key(el: HTMLElement, name: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
}

describe('WrStatistic, a disabled toggle', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const setup = async (change?: (host: Host) => void): Promise<HTMLElement> => {
    fixture = TestBed.createComponent(Host);
    change?.(fixture.componentInstance);
    fixture.detectChanges();
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;
  };
  const set = async (change: (host: Host) => void): Promise<void> => {
    change(fixture.componentInstance);
    fixture.detectChanges();
    await fixture.whenStable();
  };

  afterEach(() => fixture?.destroy());

  it('is marked aria-disabled, leaves the tab order and carries the modifier', async () => {
    const el = await setup();

    expect(el.getAttribute('role')).toBe('button');
    expect(el.getAttribute('aria-disabled')).toBe('true');
    expect(el.hasAttribute('tabindex')).toBe(false);
    expect(el.classList).toContain('wr-statistic--disabled');
  });

  it('still says whether it is pressed', async () => {
    const el = await setup(host => host.pressed.set(true));

    expect(el.getAttribute('aria-pressed')).toBe('true');
    expect(el.classList).toContain('wr-statistic--pressed');
  });

  it('does nothing on a click, Enter or Space', async () => {
    const el = await setup();

    el.click();
    key(el, 'Enter');
    const space = key(el, ' ');
    await fixture.whenStable();

    expect(fixture.componentInstance.pressed()).toBe(false);
    // Space still does not scroll the page from a button.
    expect(space.defaultPrevented).toBe(true);
  });

  it('asks for nothing while controlled', async () => {
    const el = await setup(host => host.controlled.set(true));

    el.click();
    key(el, 'Enter');
    await fixture.whenStable();

    expect(fixture.componentInstance.requests).toEqual([]);
  });

  it('takes its tab stop back and presses again once enabled', async () => {
    const el = await setup();

    await set(host => host.disabled.set(false));
    expect(el.getAttribute('tabindex')).toBe('0');
    expect(el.hasAttribute('aria-disabled')).toBe(false);
    expect(el.classList).not.toContain('wr-statistic--disabled');

    el.click();
    await fixture.whenStable();
    expect(fixture.componentInstance.pressed()).toBe(true);

    await set(host => host.disabled.set(true));
    expect(el.hasAttribute('tabindex')).toBe(false);
    expect(el.getAttribute('aria-disabled')).toBe('true');
  });

  it('means nothing on a static card', async () => {
    const el = await setup(host => host.pressed.set(undefined));

    expect(el.className).toBe('wr-statistic');
    expect(el.hasAttribute('aria-disabled')).toBe(false);
    expect(el.hasAttribute('tabindex')).toBe(false);
  });

  it('leaves no trace when a disabled toggle turns static', async () => {
    const el = await setup();

    await set(host => host.pressed.set(undefined));

    expect(el.className).toBe('wr-statistic');
    expect(['role', 'tabindex', 'aria-pressed', 'aria-disabled'].map(name => el.getAttribute(name))).toEqual([
      null,
      null,
      null,
      null,
    ]);
  });

  it('takes a bare `disabled` attribute', async () => {
    const bare = TestBed.createComponent(BareHost);
    bare.detectChanges();
    await bare.whenStable();
    const el = (bare.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;

    expect(el.getAttribute('aria-disabled')).toBe('true');
    bare.destroy();
  });

  it('reports it through the harness', async () => {
    await setup();
    const harness = await TestbedHarnessEnvironment.loader(fixture).getHarness(WrStatisticHarness);
    expect(await harness.isDisabled()).toBe(true);

    await set(host => host.disabled.set(false));
    expect(await harness.isDisabled()).toBe(false);

    await set(host => {
      host.disabled.set(true);
      host.pressed.set(undefined);
    });
    expect(await harness.isDisabled()).toBe(false);
  });
});

describe('WrStatistic, disabled, and the attributes of its consumer', () => {
  it('keeps the consumer’s tab stop and gives its aria-disabled back', async () => {
    const fixture = TestBed.createComponent(OwnAttrsHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;
    expect(el.getAttribute('aria-disabled')).toBe('false');

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('tabindex')).toBe('-1');
    expect(el.getAttribute('aria-disabled')).toBe('true');

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('tabindex')).toBe('-1');
    expect(el.getAttribute('aria-disabled')).toBe('false');
    fixture.destroy();
  });

  it('gives back the aria-disabled the consumer had when the card turned disabled, not when it became pressable', async () => {
    const fixture = TestBed.createComponent(OwnAttrsHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;
    el.setAttribute('aria-disabled', 'mixed');

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('aria-disabled')).toBe('true');

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('aria-disabled')).toBe('mixed');
  });

  it('gives back the aria-disabled the consumer bound while the card was disabled', async () => {
    const fixture = TestBed.createComponent(BoundAriaHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('aria-disabled')).toBe('true');

    fixture.componentInstance.aria.set('mixed');
    fixture.detectChanges();
    await new Promise<void>(resolve => setTimeout(resolve));
    expect(el.getAttribute('aria-disabled')).toBe('true');

    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('aria-disabled')).toBe('mixed');
    fixture.destroy();
  });

  it('gives back a consumer value bound in the same pass that re-enables the card', async () => {
    const fixture = TestBed.createComponent(BoundAriaHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;

    fixture.componentInstance.disabled.set(true);
    fixture.detectChanges();
    await fixture.whenStable();

    fixture.componentInstance.aria.set('mixed');
    fixture.componentInstance.disabled.set(false);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(el.getAttribute('aria-disabled')).toBe('mixed');
    fixture.destroy();
  });
});
