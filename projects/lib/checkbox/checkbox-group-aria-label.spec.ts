import { Component, signal } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { WrFormField } from 'ngwr/form';
import { beforeEach, describe, expect, it } from 'vitest';

import { WrCheckbox } from './checkbox';
import { WrCheckboxGroup } from './checkbox-group';

@Component({
  imports: [WrCheckbox, WrCheckboxGroup, WrFormField],
  template: `
    <wr-checkbox-group data-k="bound" [ariaLabel]="name()"
      ><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group
    >
    <wr-checkbox-group data-k="static" ariaLabel="Static"
      ><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group
    >
    <wr-checkbox-group data-k="own" aria-label="Own"><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group>
    <wr-checkbox-group data-k="own-bound" aria-label="Own" [ariaLabel]="name()"
      ><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group
    >
    <h3 id="question">Question</h3>
    <wr-checkbox-group data-k="labelled" aria-labelledby="question" ariaLabel="Ignored"
      ><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group
    >
    <wr-form-field label="Field">
      <wr-checkbox-group data-k="field" [ariaLabel]="name()"
        ><wr-checkbox checkboxValue="a">A</wr-checkbox></wr-checkbox-group
      >
    </wr-form-field>
  `,
})
class Host {
  readonly name = signal<string | null>('Named');
}

describe('WrCheckboxGroup ariaLabel', () => {
  let fixture: ComponentFixture<Host>;

  const at = (key: string): HTMLElement =>
    (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>(`wr-checkbox-group[data-k="${key}"]`)!;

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
