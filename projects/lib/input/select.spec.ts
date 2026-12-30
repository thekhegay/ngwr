/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { FormControl, ReactiveFormsModule, Validators } from '@angular/forms';

import { WrFormError, WrFormField } from 'ngwr/form';
import { WrInput, WrInputGroup } from 'ngwr/input';
import { describe, expect, it } from 'vitest';

import { compileSass } from '../spec-sass';

import { WrInputHarness } from './testing';

const css = compileSass(`@use 'input/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

/** The selector of the rule that draws the chevron. */
const [, CHEVRON, PAINT] = /(select(?:\.wr-input)+:not\([^{]*?)\s*\{([^}]*linear-gradient[^}]*)\}/.exec(css)!;

@Component({
  imports: [ReactiveFormsModule, WrFormField, WrFormError, WrInput, WrInputGroup],
  template: `
    <wr-form-field label="Country" hint="Where you live.">
      <select wrInput [formControl]="country">
        <option value="">None</option>
        <option value="kz">Kazakhstan</option>
      </select>
      <wr-form-error key="required">Pick one.</wr-form-error>
    </wr-form-field>

    <select wrInput class="small" size="sm" (valueInput)="typed.set($event)">
      <option value="a">A</option>
      <option value="b">B</option>
    </select>
    <select wrInput class="many" multiple>
      <option>A</option>
    </select>
    <select wrInput class="rows" size="4">
      <option>A</option>
    </select>
    <select wrInput class="bound" [attr.size]="rows">
      <option>A</option>
    </select>
    <wr-input-group
      ><select wrInput class="grouped" disabled>
        <option>A</option>
      </select></wr-input-group
    >
  `,
})
class Host {
  readonly rows = 3;
  readonly typed = signal('');
  readonly country = new FormControl('', { nonNullable: true, validators: Validators.required.bind(Validators) });
}

describe('select[wrInput]', () => {
  function setup(): { fixture: ReturnType<typeof TestBed.createComponent<Host>>; root: HTMLElement } {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    return { fixture, root: fixture.nativeElement as HTMLElement };
  }

  it('takes the field classes and its size', () => {
    const { root } = setup();

    expect(root.querySelector('select')!.classList).toContain('wr-input');
    expect(root.querySelector('.small')!.classList).toContain('wr-input--sm');
    expect([...root.querySelector('.rows')!.classList].sort()).toEqual(['rows', 'wr-input']);
    expect(root.querySelector('.rows')!.getAttribute('size')).toBe('4');
  });

  it('draws a chevron on a dropdown, and none on a list', () => {
    const { root } = setup();

    for (const name of ['wr-form-field select', '.small', '.grouped']) {
      expect(root.querySelector(name)!.matches(CHEVRON), name).toBe(true);
    }
    for (const name of ['.many', '.rows', '.bound']) {
      expect(root.querySelector(name)!.matches(CHEVRON), name).toBe(false);
    }
  });

  it('lays the chevron over the ground of the field, which a theme may draw with images', () => {
    expect(PAINT).toMatch(/background:[^;]*linear-gradient[^;]*,\s*var\(--_ground, var\(--wr-input-bg\)\);/);
    expect(PAINT).not.toContain('background-image');
  });

  it('is named, described and marked invalid by its form field', () => {
    const { fixture, root } = setup();
    const select = root.querySelector('select')!;

    expect(root.querySelector('label')!.htmlFor).toBe(select.id);
    expect(select.getAttribute('aria-describedby')).toContain('-hint');

    fixture.componentInstance.country.markAsTouched();
    fixture.detectChanges();

    expect(select.getAttribute('aria-invalid')).toBe('true');
    expect(select.getAttribute('aria-describedby')).toContain('-errors');
  });

  it('is read and driven by the input harness', async () => {
    const { fixture } = setup();
    const loader = TestbedHarnessEnvironment.loader(fixture);
    const [country, small] = await loader.getAllHarnesses(WrInputHarness);

    expect(await country.getTagName()).toBe('select');
    expect(await country.getPlaceholder()).toBe('');
    expect(await country.isReadonly()).toBe(false);

    await country.setValue('kz');
    await small.setValue('b');

    expect(fixture.componentInstance.country.value).toBe('kz');
    expect(fixture.componentInstance.typed()).toBe('b');
    await expect(small.setValue('z')).rejects.toThrow('no option');
  });
});
