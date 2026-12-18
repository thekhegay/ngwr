import { Component, inject, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrSlot } from './slot';
import { WrSlotOutlet } from './slot-outlet';
import { WrSlots } from './slots';

@Component({
  selector: 'wr-spec-screen-a',
  imports: [WrSlot],
  template: `<ng-container *wrSlot="'actions'"
    ><button type="button" (click)="count.set(count() + 1)">A {{ count() }}</button></ng-container
  >`,
})
class ScreenA {
  readonly count = signal(0);
}

@Component({
  selector: 'wr-spec-screen-b',
  imports: [WrSlot],
  template: `<ng-container *wrSlot="name()"><button type="button">B</button></ng-container>`,
})
class ScreenB {
  readonly name = signal('actions');
}

@Component({
  selector: 'wr-spec-screen-c',
  imports: [WrSlot],
  template: `<ng-container *wrSlot="'side'"><span>C</span></ng-container>`,
})
class ScreenC {}

/** A shell with the outlet in its header, and the screens under it as a router would hold them. */
@Component({
  imports: [WrSlotOutlet, ScreenA, ScreenB, ScreenC],
  template: `
    <header><ng-container wrSlotOutlet="actions" /></header>
    <aside><ng-container wrSlotOutlet="side" /></aside>
    <main>
      @if (a()) {
        <wr-spec-screen-a />
      }
      @if (b()) {
        <wr-spec-screen-b />
      }
      @if (c()) {
        <wr-spec-screen-c />
      }
    </main>
  `,
})
class Shell {
  readonly a = signal(true);
  readonly b = signal(false);
  readonly c = signal(false);
  readonly slots = inject(WrSlots);
}

async function render(): Promise<ComponentFixture<Shell>> {
  const fixture = TestBed.createComponent(Shell);
  await fixture.whenStable();
  return fixture;
}

const text = (fixture: ComponentFixture<Shell>, tag: string): string =>
  ((fixture.nativeElement as HTMLElement).querySelector(tag)?.textContent ?? '').trim();

describe('WrSlot and WrSlotOutlet', () => {
  it('draws the template of a screen in the outlet of its name, and nowhere else', async () => {
    const fixture = await render();

    expect(text(fixture, 'header')).toBe('A 0');
    expect(text(fixture, 'aside')).toBe('');
    expect(text(fixture, 'main')).toBe('');
  });

  it('keeps the template bound to its screen', async () => {
    const fixture = await render();

    (fixture.nativeElement as HTMLElement).querySelector<HTMLButtonElement>('header button')?.click();
    await fixture.whenStable();

    expect(text(fixture, 'header')).toBe('A 1');
  });

  it('keeps the next screen when the old one is destroyed after it registered', async () => {
    const fixture = await render();

    fixture.componentInstance.b.set(true);
    await fixture.whenStable();
    expect(text(fixture, 'header')).toBe('B');

    fixture.componentInstance.a.set(false);
    await fixture.whenStable();
    expect(text(fixture, 'header')).toBe('B');
  });

  it('keeps the view of a slot while another slot changes', async () => {
    const fixture = await render();
    const host = fixture.nativeElement as HTMLElement;
    const button = host.querySelector('header button');

    fixture.componentInstance.c.set(true);
    await fixture.whenStable();

    expect(text(fixture, 'aside')).toBe('C');
    expect(host.querySelector('header button')).toBe(button);
  });

  it('clears the outlet when the screen on show is destroyed', async () => {
    const fixture = await render();

    fixture.componentInstance.a.set(false);
    await fixture.whenStable();

    expect(text(fixture, 'header')).toBe('');
    expect(fixture.componentInstance.slots.template('actions')).toBeNull();
  });

  it('brings the earlier screen back when the later one leaves', async () => {
    const fixture = await render();

    fixture.componentInstance.b.set(true);
    await fixture.whenStable();
    fixture.componentInstance.b.set(false);
    await fixture.whenStable();

    expect(text(fixture, 'header')).toBe('A 0');
  });

  it('moves a template when its slot name changes', async () => {
    const fixture = await render();
    fixture.componentInstance.a.set(false);
    fixture.componentInstance.b.set(true);
    await fixture.whenStable();

    const screen = fixture.debugElement.children.at(-1)?.children[0].componentInstance as ScreenB;
    screen.name.set('side');
    await fixture.whenStable();

    expect(text(fixture, 'header')).toBe('');
    expect(text(fixture, 'aside')).toBe('B');
  });

  it('says whether a slot is filled', async () => {
    const fixture = await render();

    expect(fixture.componentInstance.slots.template('actions')).not.toBeNull();
    expect(fixture.componentInstance.slots.template('side')).toBeNull();
  });
});
