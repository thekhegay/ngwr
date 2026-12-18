import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrFileUpload } from './file-upload';

@Component({
  imports: [WrFileUpload, WrFormField],
  template: `
    <wr-file-upload data-k="bound" [ariaLabel]="name()" />
    <wr-file-upload data-k="static" ariaLabel="Static" />
    <wr-file-upload data-k="override" ariaLabel="Ignored" dropZoneLabel="Whole name" />
    <wr-form-field label="Field">
      <wr-file-upload data-k="field" [ariaLabel]="name()" />
    </wr-form-field>
  `,
})
class Host {
  readonly name = signal<string | null>('Passport scan');
}

describe('WrFileUpload ariaLabel', () => {
  let fixture: ComponentFixture<Host>;

  const zone = (key: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `wr-file-upload[data-k="${key}"] .wr-file-upload__zone`
    )!;

  /** The text of every element the zone's `aria-labelledby` points at, in order. */
  const named = (key: string): string[] =>
    (zone(key).getAttribute('aria-labelledby') ?? '')
      .split(' ')
      .filter(Boolean)
      .map(id => document.getElementById(id)!.textContent.replace(/\s+/g, ' ').trim());

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    document.body.appendChild(fixture.nativeElement);
    await fixture.whenStable();
  });

  it('reads the name before the visible copy of the zone', () => {
    const copy = zone('bound').querySelector('.wr-file-upload__hint')!.textContent.replace(/\s+/g, ' ').trim();

    expect(named('bound')).toEqual(['Passport scan', copy]);
    expect(named('static')).toEqual(['Static', copy]);
    expect(zone('bound').hasAttribute('aria-label')).toBe(false);
  });

  it('shows the name to nobody', () => {
    const id = zone('bound').getAttribute('aria-labelledby')!.split(' ')[0];

    expect(document.getElementById(id)!.hidden).toBe(true);
  });

  it('goes back to the visible copy alone without it', async () => {
    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(named('bound')).toHaveLength(1);
  });

  it('takes the place of the label of a surrounding field', async () => {
    expect(named('field')[0]).toBe('Passport scan');
    expect(named('field')).toHaveLength(2);

    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(named('field')[0]).toContain('Field');
  });

  it('gives way to dropZoneLabel, which is the whole name', () => {
    expect(zone('override').getAttribute('aria-label')).toBe('Whole name');
    expect(zone('override').hasAttribute('aria-labelledby')).toBe(false);
  });
});
