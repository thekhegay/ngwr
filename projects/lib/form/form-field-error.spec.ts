/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { WrCheckbox } from 'ngwr/checkbox';
import { WrInput } from 'ngwr/input';
import { wrFocusFirstInvalid } from 'ngwr/utils';
import { describe, expect, it, vi } from 'vitest';

import { WrFormError, WrFormField } from './form-field';
import { WrFormFieldHarness } from './testing';

// eslint-disable-next-line @typescript-eslint/unbound-method -- the field matches it by identity
const REQUIRED = Validators.required;

@Component({
  imports: [ReactiveFormsModule, WrFormField, WrFormError, WrInput, WrCheckbox],
  template: `
    <wr-form-field label="Code" hint="Six digits." [error]="error()">
      <input wrInput [formControl]="code" />
      <wr-form-error key="required">Enter the code.</wr-form-error>
    </wr-form-field>
    <wr-form-field label="Plain" [error]="error()"><input wrInput /></wr-form-field>
    <wr-form-field label="Terms" [error]="error()"><wr-checkbox>Agree</wr-checkbox></wr-form-field>
  `,
})
class Host {
  readonly error = signal<string | undefined>(undefined);
  readonly code = new FormControl('', { nonNullable: true, validators: REQUIRED });
}

describe('<wr-form-field> error input', () => {
  async function setup(): Promise<{ fixture: ComponentFixture<Host>; fields: WrFormFieldHarness[] }> {
    const fixture = TestBed.createComponent(Host);
    const loader = TestbedHarnessEnvironment.loader(fixture);
    return { fixture, fields: await loader.getAllHarnesses(WrFormFieldHarness) };
  }

  it('shows nothing extra while unset', async () => {
    const { fields } = await setup();

    expect(await fields[0].isInvalid()).toBe(false);
    expect(await fields[0].getHint()).toBe('Six digits.');
    expect(await fields[0].isControlInvalid()).toBe(false);
  });

  it('shows the string at once, announced and tied to the control', async () => {
    const { fixture, fields } = await setup();
    fixture.componentInstance.error.set('That code has expired.');

    for (const field of fields) {
      expect(await field.getErrorTexts()).toEqual(['That code has expired.']);
      expect(await field.isInvalid()).toBe(true);
    }
    expect(await fields[0].getHint()).toBeNull();
    expect(await fields[0].isControlInvalid()).toBe(true);
    expect(await fields[0].getAnnouncedDescription()).toBe('That code has expired.');
    expect(await fields[1].getAnnouncedDescription()).toBe('That code has expired.');

    const root = fixture.nativeElement as HTMLElement;
    expect(root.querySelector('.wr-form-field__error')?.getAttribute('role')).toBe('alert');
    const box = root.querySelector('wr-checkbox input')!;
    expect(box.getAttribute('aria-invalid')).toBe('true');
    expect(box.getAttribute('aria-describedby')).toContain('-errors');
  });

  it('waits while the control shows an error of its own', async () => {
    const { fixture, fields } = await setup();
    const { code, error } = fixture.componentInstance;
    error.set('That code has expired.');
    code.markAsTouched();

    expect((await fields[0].getErrors()).map(e => e.key)).toEqual(['required']);

    code.setValue('123456');
    expect(await fields[0].getErrorTexts()).toEqual(['That code has expired.']);

    error.set('');
    expect(await fields[0].isInvalid()).toBe(false);
    expect(await fields[0].isControlInvalid()).toBe(false);
  });

  it('is found by wrFocusFirstInvalid', async () => {
    const { fixture, fields } = await setup();
    fixture.componentInstance.error.set('Refused.');
    await fields[0].isInvalid();
    const root = fixture.nativeElement as HTMLElement;
    document.body.appendChild(root);
    // jsdom lays nothing out; the helper asks for boxes.
    vi.spyOn(Element.prototype, 'getClientRects').mockReturnValue([{}] as unknown as DOMRectList);

    await expect(wrFocusFirstInvalid(root, { scroll: false })).resolves.toBe(true);
    expect(document.activeElement).toBe(root.querySelector('input'));
    root.remove();
    vi.restoreAllMocks();
  });
});
