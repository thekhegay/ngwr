import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WrStatistic } from './statistic';

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic label="Overdue" [value]="value()" prefix="$" [delta]="2" [animate]="animate()" [(pressed)]="pressed"
      >3 this week</wr-statistic
    >
  `,
})
class Host {
  readonly value = signal<number | string | null>(9512);
  readonly animate = signal(false);
  readonly pressed = signal<boolean | undefined>(false);
}

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic
      label="Open"
      [value]="4"
      [animate]="false"
      [attr.role]="'status'"
      [attr.tabindex]="'-1'"
      [attr.aria-pressed]="'mixed'"
      [pressed]="pressed()"
    />
  `,
})
class OwnAttrsHost {
  readonly pressed = signal<boolean | undefined>(undefined);
}

@Component({
  imports: [WrStatistic],
  template: `
    <wr-statistic
      id="a"
      label="A"
      [value]="1"
      [animate]="false"
      [pressed]="pressed('a')"
      [controlled]="controlled()"
      (pressedRequest)="onRequest('a', $event)"
    />
    <wr-statistic
      id="b"
      label="B"
      [value]="2"
      [animate]="false"
      [pressed]="pressed('b')"
      [controlled]="controlled()"
      (pressedRequest)="onRequest('b', $event)"
    />
  `,
})
class PairHost {
  readonly view = signal<'a' | 'b'>('a');
  readonly controlled = signal(true);
  /** Off makes both cards static, and `apply` off leaves a request unanswered. */
  readonly toggles = signal(true);
  apply = true;
  readonly requests: [string, boolean][] = [];

  pressed(view: 'a' | 'b'): boolean | undefined {
    return this.toggles() ? this.view() === view : undefined;
  }

  onRequest(view: 'a' | 'b', asked: boolean): void {
    this.requests.push([view, asked]);
    if (this.apply) this.view.set(view);
  }
}

/** What a button is named by: its text, without what is hidden from assistive technology. */
function nameOf(el: HTMLElement): string {
  const copy = el.cloneNode(true) as HTMLElement;
  copy.querySelectorAll('[aria-hidden="true"]').forEach(node => node.remove());
  return (copy.textContent ?? '').replace(/\s+/g, ' ').trim();
}

function key(el: HTMLElement, name: string, repeat = false): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, repeat, bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
}

describe('WrStatistic as a toggle', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const setup = async (pressed: boolean | undefined, animate = false): Promise<HTMLElement> => {
    fixture = TestBed.createComponent(Host);
    fixture.componentInstance.pressed.set(pressed);
    fixture.componentInstance.animate.set(animate);
    fixture.detectChanges();
    await fixture.whenStable();
    return (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;
  };

  afterEach(() => fixture?.destroy());

  it('stays the static card without `pressed`: no role, no tab stop, no modifier', async () => {
    const el = await setup(undefined);

    expect(el.className).toBe('wr-statistic');
    expect(['role', 'tabindex', 'aria-pressed', 'aria-label'].map(name => el.getAttribute(name))).toEqual([
      null,
      null,
      null,
      null,
    ]);
    expect(el.querySelector('.wr-statistic__final')).toBeNull();

    el.click();
    const space = key(el, ' ');
    await fixture.whenStable();

    expect(space.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.pressed()).toBeUndefined();
    expect(el.hasAttribute('aria-pressed')).toBe(false);
  });

  it('is a button with a tab stop and `aria-pressed`', async () => {
    const el = await setup(false);

    expect([el.getAttribute('role'), el.getAttribute('tabindex'), el.getAttribute('aria-pressed')]).toEqual([
      'button',
      '0',
      'false',
    ]);
    expect(el.classList.contains('wr-statistic--pressable')).toBe(true);
    expect(el.classList.contains('wr-statistic--pressed')).toBe(false);
  });

  it('flips on a click and writes the model back', async () => {
    const el = await setup(false);

    el.click();
    await fixture.whenStable();

    expect(fixture.componentInstance.pressed()).toBe(true);
    expect(el.getAttribute('aria-pressed')).toBe('true');
    expect(el.classList.contains('wr-statistic--pressed')).toBe(true);

    el.click();
    await fixture.whenStable();

    expect(fixture.componentInstance.pressed()).toBe(false);
    expect(el.getAttribute('aria-pressed')).toBe('false');
  });

  it('flips on Enter and on Space, and Space does not scroll the page', async () => {
    const el = await setup(false);

    const enter = key(el, 'Enter');
    await fixture.whenStable();
    expect(fixture.componentInstance.pressed()).toBe(true);
    expect(enter.defaultPrevented).toBe(true);

    const space = key(el, ' ');
    await fixture.whenStable();
    expect(fixture.componentInstance.pressed()).toBe(false);
    expect(space.defaultPrevented).toBe(true);
  });

  it('does not flip again while the key is held', async () => {
    const el = await setup(false);

    key(el, ' ');
    const held = [key(el, ' ', true), key(el, ' ', true), key(el, 'Enter', true)];
    await fixture.whenStable();

    expect(fixture.componentInstance.pressed()).toBe(true);
    expect(held.every(event => event.defaultPrevented)).toBe(true);
  });

  it('leaves other keys alone', async () => {
    const el = await setup(false);

    const tab = key(el, 'Tab');
    await fixture.whenStable();

    expect(tab.defaultPrevented).toBe(false);
    expect(fixture.componentInstance.pressed()).toBe(false);
  });

  it('is named by the label, the final figure, the delta and what is projected', async () => {
    const el = await setup(false);

    expect(nameOf(el)).toBe('Overdue$9,512+2%3 this week');
    expect(el.hasAttribute('aria-label')).toBe(false);
  });

  it('keeps the frames of the count out of the name', async () => {
    const el = await setup(false, true);
    const counting = el.querySelector('wr-count-up');

    expect(counting, 'the value is counting in this environment').not.toBeNull();
    expect(counting!.getAttribute('aria-hidden')).toBe('true');
    expect(el.querySelector('.wr-statistic__final')?.textContent).toBe('9,512');
    expect(nameOf(el)).toBe('Overdue$9,512+2%3 this week');
  });

  it('does not hide the count of a static card', async () => {
    const el = await setup(undefined, true);

    expect(el.querySelector('wr-count-up')!.hasAttribute('aria-hidden')).toBe(false);
    expect(el.querySelector('.wr-statistic__final')).toBeNull();
  });

  it('drops the button when `pressed` goes back to undefined', async () => {
    const el = await setup(true);

    fixture.componentInstance.pressed.set(undefined);
    fixture.detectChanges();
    await fixture.whenStable();

    expect(el.className).toBe('wr-statistic');
    expect(['role', 'tabindex', 'aria-pressed'].map(name => el.getAttribute(name))).toEqual([null, null, null]);
  });
});

describe('WrStatistic and the attributes of its consumer', () => {
  it('leaves them on a static card, takes role and state as a toggle, and gives them back', async () => {
    const fixture = TestBed.createComponent(OwnAttrsHost);
    fixture.detectChanges();
    await fixture.whenStable();
    const el = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('wr-statistic')!;
    const attrs = (): (string | null)[] => ['role', 'tabindex', 'aria-pressed'].map(name => el.getAttribute(name));

    expect(attrs()).toEqual(['status', '-1', 'mixed']);

    fixture.componentInstance.pressed.set(true);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(attrs()).toEqual(['button', '-1', 'true']);

    fixture.componentInstance.pressed.set(undefined);
    fixture.detectChanges();
    await fixture.whenStable();
    expect(attrs()).toEqual(['status', '-1', 'mixed']);

    fixture.destroy();
  });
});

describe('WrStatistic, controlled', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<PairHost>>;

  const setup = async (change?: (host: PairHost) => void): Promise<{ a: HTMLElement; b: HTMLElement }> => {
    fixture = TestBed.createComponent(PairHost);
    change?.(fixture.componentInstance);
    fixture.detectChanges();
    await fixture.whenStable();
    const root = fixture.nativeElement as HTMLElement;
    return { a: root.querySelector<HTMLElement>('#a')!, b: root.querySelector<HTMLElement>('#b')! };
  };
  const state = (...els: HTMLElement[]): (string | null)[] => els.map(el => el.getAttribute('aria-pressed'));

  afterEach(() => fixture?.destroy());

  it('emits one request on a click, on Enter and on Space, and writes nothing', async () => {
    const { a, b } = await setup(host => (host.apply = false));
    const { requests } = fixture.componentInstance;

    b.click();
    await fixture.whenStable();
    expect(requests).toEqual([['b', true]]);
    expect(state(a, b)).toEqual(['true', 'false']);

    key(b, 'Enter');
    await fixture.whenStable();
    expect(requests).toEqual([
      ['b', true],
      ['b', true],
    ]);
    expect(state(a, b)).toEqual(['true', 'false']);

    key(a, ' ');
    await fixture.whenStable();
    expect(requests).toEqual([
      ['b', true],
      ['b', true],
      ['a', false],
    ]);
    expect(state(a, b)).toEqual(['true', 'false']);
    expect(b.classList.contains('wr-statistic--pressed')).toBe(false);
  });

  it('keeps exactly one tile of a pair pressed, also after a click on the pressed one', async () => {
    const { a, b } = await setup();

    a.click();
    await fixture.whenStable();
    expect(state(a, b)).toEqual(['true', 'false']);

    b.click();
    await fixture.whenStable();
    expect(state(a, b)).toEqual(['false', 'true']);

    b.click();
    await fixture.whenStable();
    expect(state(a, b)).toEqual(['false', 'true']);
    expect(fixture.componentInstance.view()).toBe('b');
  });

  it('emits no request without `controlled`', async () => {
    const { a, b } = await setup(host => host.controlled.set(false));

    b.click();
    key(a, 'Enter');
    await fixture.whenStable();

    expect(fixture.componentInstance.requests).toEqual([]);
    expect(state(a, b)).toEqual(['false', 'true']);
  });

  it('emits no request on a static card', async () => {
    const { a, b } = await setup(host => host.toggles.set(false));

    a.click();
    key(b, ' ');
    key(b, 'Enter');
    await fixture.whenStable();

    expect(fixture.componentInstance.requests).toEqual([]);
    expect(state(a, b)).toEqual([null, null]);
  });
});
