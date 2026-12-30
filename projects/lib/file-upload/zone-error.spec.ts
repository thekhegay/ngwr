/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { TestbedHarnessEnvironment } from '@angular/cdk/testing/testbed';
import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFileUpload } from 'ngwr/file-upload';
import { WrFormField } from 'ngwr/form';
import { describe, expect, it } from 'vitest';

import { WrFileUploadHarness } from './testing';

@Component({
  imports: [WrFileUpload, WrFormField],
  template: `
    <wr-file-upload [error]="error()" />
    <wr-form-field label="Scan" hint="One page."><wr-file-upload [error]="error()" /></wr-form-field>
  `,
})
class Host {
  readonly error = signal<string | undefined>(undefined);
}

describe('<wr-file-upload> error', () => {
  async function setup(): Promise<{ fixture: ComponentFixture<Host>; uploads: WrFileUploadHarness[] }> {
    const fixture = TestBed.createComponent(Host);
    const uploads = await TestbedHarnessEnvironment.loader(fixture).getAllHarnesses(WrFileUploadHarness);
    return { fixture, uploads };
  }

  it('shows nothing while unset or blank', async () => {
    const { fixture, uploads } = await setup();
    fixture.componentInstance.error.set('  ');

    expect(await uploads[0].getError()).toBeNull();
    expect(await uploads[0].isInvalid()).toBe(false);
    const zone = (fixture.nativeElement as HTMLElement).querySelector('.wr-file-upload__zone')!;
    expect(zone.hasAttribute('aria-describedby')).toBe(false);
  });

  it('shows, announces and ties the refusal to the zone', async () => {
    const { fixture, uploads } = await setup();
    fixture.componentInstance.error.set('The file does not open.');

    for (const upload of uploads) {
      expect(await upload.getError()).toBe('The file does not open.');
      expect(await upload.isInvalid()).toBe(true);
    }

    const root = fixture.nativeElement as HTMLElement;
    const [alone, fielded] = root.querySelectorAll('wr-file-upload');
    const message = alone.querySelector('.wr-file-upload__zone-error')!;
    expect(alone.classList).toContain('wr-file-upload--invalid');
    expect(message.getAttribute('role')).toBe('alert');
    expect(alone.querySelector('.wr-file-upload__zone')!.getAttribute('aria-describedby')).toBe(message.id);

    // In a field, the hint is still read along with it.
    const described = fielded.querySelector('.wr-file-upload__zone')!.getAttribute('aria-describedby')!.split(' ');
    expect(described.length).toBe(2);
    expect(described[0]).toContain('-hint');
  });
});
