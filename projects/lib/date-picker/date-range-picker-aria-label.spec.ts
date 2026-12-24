import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { WrI18n, provideWrI18n, provideWrI18nStaticLoader } from 'ngwr/i18n';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { WrDateRangePicker } from './date-range-picker';

@Component({
  imports: [WrDateRangePicker, WrFormField],
  template: `
    <wr-form-field label="Holiday">
      <wr-date-range-picker data-k="field" [ariaLabel]="fieldName()" />
    </wr-form-field>
    <wr-date-range-picker data-k="bound" [ariaLabel]="name()" />
    <wr-date-range-picker data-k="static" ariaLabel="Static" />
  `,
})
class Host {
  readonly name = signal<string | null>('Report period');
  readonly fieldName = signal<string | null>(null);
}

describe('WrDateRangePicker ariaLabel', () => {
  let fixture: ComponentFixture<Host>;

  const group = (key: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(
      `wr-date-range-picker[data-k="${key}"] wr-input-group`
    )!;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('names the pair of fields as a group, bound or as a static attribute', () => {
    expect(group('bound').getAttribute('role')).toBe('group');
    expect(group('bound').getAttribute('aria-label')).toBe('Report period');
    expect(group('static').getAttribute('role')).toBe('group');
    expect(group('static').getAttribute('aria-label')).toBe('Static');
  });

  it('keeps the name of each field', () => {
    const names = [...group('bound').querySelectorAll('input')].map(input => input.getAttribute('aria-label'));

    expect(names).toEqual(['Range start', 'Range end']);
  });

  it('is a group named by the label of its field', () => {
    const label = (fixture.nativeElement as HTMLElement).querySelector('label')!;

    expect(group('field').getAttribute('role')).toBe('group');
    expect(group('field').getAttribute('aria-labelledby')).toBe(label.id);
    expect(group('field').hasAttribute('aria-label')).toBe(false);
    const names = [...group('field').querySelectorAll('input')].map(input => input.getAttribute('aria-label'));
    expect(names).toEqual(['Range start', 'Range end']);
  });

  it('keeps its own name ahead of the field label', async () => {
    fixture.componentInstance.fieldName.set('Summer holiday');
    await fixture.whenStable();

    expect(group('field').getAttribute('aria-label')).toBe('Summer holiday');
    expect(group('field').hasAttribute('aria-labelledby')).toBe(false);
  });

  it('is no group without a name', async () => {
    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(group('bound').hasAttribute('role')).toBe(false);
    expect(group('bound').hasAttribute('aria-label')).toBe(false);
  });
});

describe('the name of the open panel of WrDateRangePicker', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('follows a language switched while it is open', async () => {
    const settle = async (): Promise<void> => {
      TestBed.tick();
      await Promise.resolve();
      await Promise.resolve();
      TestBed.tick();
    };

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [
        provideWrI18n({ defaultLocale: 'en', availableLocales: ['en', 'de'], storageKey: null }),
        provideWrI18nStaticLoader({
          en: { datePicker: { panelRange: 'Range panel' } },
          de: { datePicker: { panelRange: 'Zeitraum' } },
        }),
      ],
    });
    const i18n = TestBed.inject(WrI18n);
    await settle();
    const fixture = TestBed.createComponent(WrDateRangePicker);
    await settle();
    fixture.componentInstance.open();
    await settle();
    const name = (): string | null => document.querySelector('.wr-date-picker-overlay')!.getAttribute('aria-label');
    expect(name()).toBe('Range panel');

    i18n.use('de');
    await settle();
    expect(name()).toBe('Zeitraum');
    fixture.destroy();
  });
});
