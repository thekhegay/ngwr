/**
 * @license
 *
 * Use of this source code is governed by an MIT-style license that can be
 * found in the LICENSE file at https://github.com/thekhegay/ngwr/blob/main/LICENSE
 */

import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass, matchedDeclarations } from '../spec-sass';

import { WrFileUpload } from './file-upload';

@Component({
  imports: [WrFileUpload],
  template: `<wr-file-upload [readonly]="locked()" [ariaLabel]="name()" [pickLabel]="pick()" />`,
})
class Host {
  readonly locked = signal(true);
  readonly name = signal<string | null>('Attachments');
  readonly pick = signal<string | null>(null);
}

describe('WrFileUpload read-only', () => {
  let fixture: ComponentFixture<Host>;

  const find = (selector: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(selector)!;
  const hint = (): string => find('.wr-file-upload__hint').textContent.trim();

  beforeEach(() => {
    fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
  });

  afterEach(() => TestBed.resetTestingModule());

  it('does not ask for a file', () => {
    expect(hint()).toBe('');

    fixture.componentInstance.locked.set(false);
    fixture.detectChanges();

    expect(hint()).toContain('Click to browse');
  });

  it('keeps a label the app gave', () => {
    fixture.componentInstance.pick.set('Locked');
    fixture.detectChanges();

    expect(hint()).toBe('Locked');
  });

  it('keeps the copy where nothing else names the zone', () => {
    fixture.componentInstance.name.set(null);
    fixture.detectChanges();

    expect(hint()).toContain('Click to browse');
  });
});

describe('the x of a file row', () => {
  it(
    'does not shrink beside a long name',
    () => {
      const css = compileSass(`@use 'file-upload/styles';`);
      document.body.innerHTML = '<button class="wr-file-upload__remove"></button>';

      expect(matchedDeclarations(css, document.querySelector('button')!).get('flex')).toBe('0 0 auto');
      document.body.replaceChildren();
    },
    COMPILE_TIMEOUT
  );
});
