import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrDropdown, WrDropdownItem, WrDropdownMenu } from 'ngwr/dropdown';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { WrPopover } from './popover';
import { WrTooltip } from './tooltip';

@Component({
  imports: [WrDropdown, WrDropdownItem, WrDropdownMenu, WrPopover, WrTooltip],
  template: `
    <button type="button" class="both" wrTooltip="More actions" [wrDropdown]="menu">M</button>
    <div class="around" wrPopover="Sorted by name" mode="tooltip">
      <button type="button" class="inside" [wrDropdown]="menu">M</button>
    </div>
    <button type="button" class="section" wrTooltip="Fold the section" aria-expanded="true">S</button>
    <wr-dropdown-menu #menu>
      <wr-dropdown-item>Rename</wr-dropdown-item>
    </wr-dropdown-menu>
  `,
})
class Host {}

@Component({
  imports: [WrTooltip, WrDropdown, WrDropdownMenu],
  template: `
    <button type="button" wrTooltip="More actions" [wrDropdown]="menu">M</button>
    <wr-dropdown-menu #menu />
  `,
})
class TooltipFirst {}

describe('a tooltip and a menu on one trigger', () => {
  let fixture: ComponentFixture<Host>;

  const el = (cls: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`.${cls}`)!;
  const tooltip = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-tooltip-overlay');
  const menu = (): HTMLElement | null => document.querySelector<HTMLElement>('.wr-dropdown-menu');

  function wait(ms: number): void {
    vi.advanceTimersByTime(ms);
    fixture.detectChanges();
  }

  beforeEach(() => {
    vi.useFakeTimers();
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => {
    fixture.destroy();
    vi.useRealTimers();
  });

  it('keeps the menu semantics of the trigger', () => {
    expect(el('both').getAttribute('aria-haspopup')).toBe('menu');
    expect(el('both').getAttribute('aria-expanded')).toBe('false');

    const first = TestBed.createComponent(TooltipFirst);
    first.detectChanges();
    const trigger = (first.nativeElement as HTMLElement).querySelector('button')!;
    expect(trigger.getAttribute('aria-haspopup')).toBe('menu');
    expect(trigger.getAttribute('aria-expanded')).toBe('false');
    first.destroy();
  });

  it('does not open over a menu the same press has opened', () => {
    el('both').dispatchEvent(new MouseEvent('mouseenter'));
    wait(40);
    el('both').click();
    fixture.detectChanges();
    expect(menu()).not.toBeNull();

    wait(200);
    expect(tooltip()).toBeNull();
  });

  it('does not open over the menu of a trigger inside its host', () => {
    el('around').dispatchEvent(new MouseEvent('mouseenter'));
    wait(40);
    el('inside').click();
    fixture.detectChanges();

    wait(200);
    expect(menu()).not.toBeNull();
    expect(tooltip()).toBeNull();
  });

  it('opens as before once the menu is closed', () => {
    el('both').click();
    fixture.detectChanges();
    el('both').click();
    fixture.detectChanges();
    el('both').dispatchEvent(new MouseEvent('mouseenter'));

    wait(200);
    expect(tooltip()?.textContent?.trim()).toBe('More actions');
  });

  it('opens on an expanded host that has no popup', () => {
    el('section').dispatchEvent(new MouseEvent('mouseenter'));

    wait(200);
    expect(tooltip()?.textContent?.trim()).toBe('Fold the section');
  });
});
