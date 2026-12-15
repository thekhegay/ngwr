import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrButton } from './button';

@Component({
  imports: [WrButton],
  template: `
    <button
      wr-btn
      id="native"
      type="button"
      [disabled]="disabled()"
      [loading]="loading()"
      [focusableWhenDisabled]="soft()"
      [pressed]="pressed()"
      (click)="clicks.push('native')"
    >
      Next
    </button>
    <wr-btn id="element" [disabled]="disabled()" [focusableWhenDisabled]="soft()" (click)="clicks.push('element')">
      Next
    </wr-btn>
    <a
      wr-btn
      id="link"
      href="#next"
      [disabled]="disabled()"
      [focusableWhenDisabled]="soft()"
      (click)="clicks.push('link')"
      >Next</a
    >
    <button wr-btn id="bare" type="button" disabled focusableWhenDisabled>Bare</button>
  `,
})
class Host {
  readonly disabled = signal(true);
  readonly loading = signal(false);
  readonly soft = signal(true);
  readonly pressed = signal<boolean | undefined>(undefined);
  readonly clicks: string[] = [];
}

function key(el: HTMLElement, name: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key: name, bubbles: true, cancelable: true });
  el.dispatchEvent(event);
  return event;
}

/**
 * A disabled button that stays focusable: `aria-disabled` in place of `disabled`, on each
 * of the three hosts. What it must not do is act, and what it must do is keep the focus.
 */
describe('WrButton focusableWhenDisabled', () => {
  let fixture: ReturnType<typeof TestBed.createComponent<Host>>;

  const mount = (change?: (host: Host) => void): void => {
    fixture = TestBed.createComponent(Host);
    change?.(fixture.componentInstance);
    document.body.appendChild(fixture.nativeElement as HTMLElement);
    fixture.detectChanges();
  };
  const set = (change: (host: Host) => void): void => {
    change(fixture.componentInstance);
    fixture.detectChanges();
  };
  const el = (id: string): HTMLElement => (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`#${id}`)!;
  const hosts = ['native', 'element', 'link'] as const;

  afterEach(() => {
    (fixture.nativeElement as HTMLElement).remove();
    fixture.destroy();
  });

  for (const id of hosts) {
    it(`marks the ${id} host aria-disabled and leaves the disabled attribute off`, () => {
      mount();

      expect(el(id).getAttribute('aria-disabled')).toBe('true');
      expect(el(id).hasAttribute('disabled')).toBe(false);
      expect(el(id).classList).toContain('wr-btn--aria-disabled');
    });

    it(`keeps the ${id} host in the tab order and focusable`, () => {
      mount();

      expect(el(id).tabIndex).toBe(0);
      el(id).focus();
      expect(document.activeElement).toBe(el(id));
    });

    it(`does nothing on a click of the ${id} host, for its own listeners too`, () => {
      mount();

      const event = new MouseEvent('click', { bubbles: true, cancelable: true });
      el(id).dispatchEvent(event);

      expect(fixture.componentInstance.clicks).toEqual([]);
      expect(event.defaultPrevented).toBe(true);
    });

    it(`keeps the focus on the ${id} host when it turns off under it, and acts again once on`, () => {
      mount(host => host.disabled.set(false));
      el(id).focus();

      set(host => host.disabled.set(true));
      expect(document.activeElement).toBe(el(id));
      expect(el(id).getAttribute('aria-disabled')).toBe('true');

      set(host => host.disabled.set(false));
      expect(el(id).hasAttribute('aria-disabled')).toBe(false);
      expect(el(id).classList).not.toContain('wr-btn--aria-disabled');
      el(id).click();
      expect(fixture.componentInstance.clicks).toEqual([id]);
    });
  }

  it('does nothing on Enter and Space of the element host, and Space still does not scroll', () => {
    mount();

    key(el('element'), 'Enter');
    const space = key(el('element'), ' ');

    expect(fixture.componentInstance.clicks).toEqual([]);
    expect(space.defaultPrevented).toBe(true);
  });

  it('does not follow the link on Enter', () => {
    mount();

    expect(key(el('link'), 'Enter').defaultPrevented).toBe(true);
  });

  it('does not flip a toggle', () => {
    mount(host => host.pressed.set(false));

    el('native').click();
    fixture.detectChanges();

    expect(el('native').getAttribute('aria-pressed')).toBe('false');
  });

  it('covers a loading button too, which is off while it loads', () => {
    mount(host => host.disabled.set(false));
    el('native').focus();

    set(host => host.loading.set(true));

    expect(el('native').hasAttribute('disabled')).toBe(false);
    expect(el('native').getAttribute('aria-disabled')).toBe('true');
    expect(el('native').getAttribute('aria-busy')).toBe('true');
    expect(document.activeElement).toBe(el('native'));
  });

  it('changes nothing about a button that is on', () => {
    mount(host => host.disabled.set(false));

    for (const id of hosts) {
      expect(el(id).hasAttribute('aria-disabled')).toBe(false);
      expect(el(id).hasAttribute('disabled')).toBe(false);
      el(id).click();
    }
    expect(fixture.componentInstance.clicks).toEqual(['native', 'element', 'link']);
  });

  it('is plain disabled without the input: the attribute, and no tab stop', () => {
    mount(host => host.soft.set(false));

    expect(el('native').hasAttribute('disabled')).toBe(true);
    expect(el('native').hasAttribute('aria-disabled')).toBe(false);
    expect(el('element').hasAttribute('tabindex')).toBe(false);
    expect(el('link').getAttribute('tabindex')).toBe('-1');
    for (const id of hosts) expect(el(id).classList).not.toContain('wr-btn--aria-disabled');
  });

  it('turns to plain disabled when the input is switched off, and back', () => {
    mount();

    set(host => host.soft.set(false));
    expect(el('native').hasAttribute('disabled')).toBe(true);
    expect(el('native').hasAttribute('aria-disabled')).toBe(false);

    set(host => host.soft.set(true));
    expect(el('native').hasAttribute('disabled')).toBe(false);
    expect(el('native').getAttribute('aria-disabled')).toBe('true');
  });

  it('takes both inputs as bare attributes', () => {
    mount();

    expect(el('bare').getAttribute('aria-disabled')).toBe('true');
    expect(el('bare').hasAttribute('disabled')).toBe(false);
  });

  it('gives the modifier the disabled look', () => {
    const css = compileSass("@use 'button/styles';");
    const rule = /\.wr-btn\[disabled\][^{]*\{[^}]*\}/.exec(css)?.[0] ?? '';

    expect(rule).toContain('.wr-btn--aria-disabled');
    expect(rule).toContain('pointer-events: none');
    expect(rule).toContain('opacity: var(--wr-disabled-opacity)');
  });
});
