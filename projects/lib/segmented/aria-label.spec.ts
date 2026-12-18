import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrSegmented } from './segmented';

@Component({
  imports: [WrSegmented, WrFormField],
  template: `
    <wr-segmented data-k="bound" [ariaLabel]="name()" [options]="options" />
    <wr-segmented data-k="static" ariaLabel="Static" [options]="options" />
    <wr-segmented data-k="own" aria-label="Own" [options]="options" />
    <wr-segmented data-k="own-bound" aria-label="Own" [ariaLabel]="name()" [options]="options" />
    <h3 id="question">Question</h3>
    <wr-segmented data-k="labelled" aria-labelledby="question" ariaLabel="Ignored" [options]="options" />
    <wr-form-field label="Field">
      <wr-segmented data-k="field" [ariaLabel]="name()" [options]="options" />
    </wr-form-field>
  `,
})
class Host {
  readonly name = signal<string | null>('Named');
  readonly options = [{ value: 'a', label: 'A' }];
}

describe('WrSegmented ariaLabel', () => {
  let fixture: ComponentFixture<Host>;

  const at = (key: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`wr-segmented[data-k="${key}"]`)!;

  beforeEach(async () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
  });

  it('names the group, bound or as a static attribute', () => {
    expect(at('bound').getAttribute('aria-label')).toBe('Named');
    expect(at('static').getAttribute('aria-label')).toBe('Static');
  });

  it('drops the name with the input', async () => {
    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(at('bound').hasAttribute('aria-label')).toBe(false);
  });

  it('leaves an aria-label of the author alone, and puts it back', async () => {
    expect(at('own').getAttribute('aria-label')).toBe('Own');
    expect(at('own-bound').getAttribute('aria-label')).toBe('Named');

    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(at('own-bound').getAttribute('aria-label')).toBe('Own');
  });

  it('gives way to an aria-labelledby of the author', () => {
    expect(at('labelled').getAttribute('aria-labelledby')).toBe('question');
    expect(at('labelled').hasAttribute('aria-label')).toBe(false);
  });

  it('wins over the label of a surrounding field', async () => {
    expect(at('field').getAttribute('aria-label')).toBe('Named');
    expect(at('field').hasAttribute('aria-labelledby')).toBe(false);

    fixture.componentInstance.name.set(null);
    await fixture.whenStable();

    expect(at('field').hasAttribute('aria-label')).toBe(false);
    expect(at('field').getAttribute('aria-labelledby')).toBeTruthy();
  });
});
