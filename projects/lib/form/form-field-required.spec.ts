import { Component, type Type, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormField, form, required } from '@angular/forms/signals';

import { WrTextarea } from 'ngwr/textarea';
import { describe, expect, it } from 'vitest';

import { WrFormField } from './form-field';

// eslint-disable-next-line @typescript-eslint/unbound-method -- the field matches it by identity
const REQUIRED = Validators.required;

interface Row {
  readonly star: boolean;
  readonly modifier: boolean;
  readonly aria: string | null;
}

/** What a field shows for `required`: the star, the host modifier and the control's `aria-required`. */
function read(root: HTMLElement, key: string): Row {
  const field = root.querySelector<HTMLElement>(`[data-k="${key}"]`)!;
  return {
    star: field.querySelector('.wr-form-field__required') !== null,
    modifier: field.classList.contains('wr-form-field--required'),
    aria: field.querySelector('textarea')!.getAttribute('aria-required'),
  };
}

const ON: Row = { star: true, modifier: true, aria: 'true' };
const OFF: Row = { star: false, modifier: false, aria: null };

@Component({
  imports: [FormField, WrFormField, WrTextarea],
  template: `
    <wr-form-field label="Bio" data-k="rule"><wr-textarea [formField]="profile.bio" /></wr-form-field>
    <wr-form-field label="Notes" data-k="free"><wr-textarea [formField]="profile.notes" /></wr-form-field>
    <wr-form-field label="Off" data-k="off" [required]="false">
      <wr-textarea [formField]="profile.bio" />
    </wr-form-field>
    <wr-form-field label="On" data-k="on" required><wr-textarea [formField]="profile.notes" /></wr-form-field>
  `,
})
class SignalHost {
  readonly must = signal(true);

  private readonly model = signal({ bio: '', notes: '' });
  readonly profile = form(this.model, path => {
    required(path.bio, { when: () => this.must(), message: 'Required.' });
  });
}

@Component({
  imports: [ReactiveFormsModule, WrFormField, WrTextarea],
  template: `
    <wr-form-field label="Bio" data-k="rule"><wr-textarea [formControl]="bio" /></wr-form-field>
    <wr-form-field label="Notes" data-k="free"><wr-textarea [formControl]="notes" /></wr-form-field>
    <wr-form-field label="Off" data-k="off" [required]="false"><wr-textarea [formControl]="bio" /></wr-form-field>
    <wr-form-field label="On" data-k="on" required><wr-textarea [formControl]="notes" /></wr-form-field>
  `,
})
class ReactiveHost {
  readonly bio = new FormControl('', REQUIRED);
  readonly notes = new FormControl('');
}

describe('<wr-form-field> required from the bound control', () => {
  it('reads a Signal Forms required() rule, and follows it when the rule turns off', () => {
    const fixture = TestBed.createComponent(SignalHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(read(root, 'rule')).toEqual(ON);
    expect(read(root, 'free')).toEqual(OFF);

    fixture.componentInstance.must.set(false);
    fixture.detectChanges();
    expect(read(root, 'rule')).toEqual(OFF);
  });

  it('reads Validators.required from a reactive control, and follows setValidators()', () => {
    const fixture = TestBed.createComponent(ReactiveHost);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(read(root, 'rule')).toEqual(ON);
    expect(read(root, 'free')).toEqual(OFF);

    fixture.componentInstance.notes.setValidators(REQUIRED);
    fixture.componentInstance.bio.clearValidators();
    fixture.changeDetectorRef.markForCheck();
    fixture.detectChanges();
    expect(read(root, 'free')).toEqual(ON);
    expect(read(root, 'rule')).toEqual(OFF);
  });

  it.each<[string, Type<unknown>]>([
    ['Signal Forms', SignalHost],
    ['reactive forms', ReactiveHost],
  ])('lets the input win over the control under %s, false included', (_, host) => {
    const fixture = TestBed.createComponent(host);
    fixture.detectChanges();
    const root = fixture.nativeElement as HTMLElement;

    expect(read(root, 'off')).toEqual(OFF);
    expect(read(root, 'on')).toEqual(ON);
  });
});
