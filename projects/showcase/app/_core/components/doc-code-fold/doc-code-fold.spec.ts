import { Component } from '@angular/core';
import { type ComponentFixture, TestBed } from '@angular/core/testing';

import { beforeEach, describe, expect, it } from 'vitest';

import { DocSectionComponent } from '../doc-section/doc-section';

import { DocCodeFoldComponent } from './doc-code-fold';

@Component({
  imports: [DocCodeFoldComponent, DocSectionComponent],
  template: `
    <ngwr-doc-section title="Basic usage">
      <ngwr-doc-code-fold><pre class="source">in a section</pre></ngwr-doc-code-fold>
    </ngwr-doc-section>
    <ngwr-doc-code-fold><pre>on its own</pre></ngwr-doc-code-fold>
  `,
})
class Host {}

describe('ngwr-doc-code-fold', () => {
  let fixture: ComponentFixture<Host>;
  let folds: HTMLElement[];

  const toggle = (fold = folds[0]): HTMLButtonElement => fold.querySelector<HTMLButtonElement>('button.toggle')!;
  const panel = (fold = folds[0]): HTMLElement => fold.querySelector<HTMLElement>('.panel')!;

  beforeEach(async () => {
    fixture = TestBed.createComponent(Host);
    await fixture.whenStable();
    folds = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll<HTMLElement>('ngwr-doc-code-fold'));
  });

  it('is closed at rest, with the code still in the DOM', () => {
    expect(toggle().textContent.trim()).toBe('Show code');
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(panel().getAttribute('hidden')).toBe('until-found');
    expect(panel().querySelector('.source')?.textContent).toBe('in a section');
  });

  it('opens and closes from the strip', async () => {
    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(toggle().textContent.trim()).toBe('Hide code');
    expect(panel().hasAttribute('hidden')).toBe(false);

    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-expanded')).toBe('false');
    expect(toggle().textContent.trim()).toBe('Show code');
    expect(panel().getAttribute('hidden')).toBe('until-found');
  });

  it('opens when find-in-page lands inside it', async () => {
    panel().dispatchEvent(new Event('beforematch'));
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-expanded')).toBe('true');
    expect(panel().hasAttribute('hidden')).toBe(false);
  });

  it('wires a native button to its own panel', () => {
    expect(toggle().type).toBe('button');
    expect(toggle().classList.contains('wr-btn')).toBe(false);
    expect(panel().id).toBeTruthy();
    expect(toggle().getAttribute('aria-controls')).toBe(panel().id);
    expect(toggle(folds[1]).getAttribute('aria-controls')).toBe(panel(folds[1]).id);
    expect(panel(folds[1]).id).not.toBe(panel().id);
  });

  it('names the strip after its section, starting with the visible text', async () => {
    expect(toggle().getAttribute('aria-label')).toBe('Show code: Basic usage');
    toggle().click();
    await fixture.whenStable();
    expect(toggle().getAttribute('aria-label')).toBe('Hide code: Basic usage');
  });

  it('leaves the visible text as the name outside a section', () => {
    expect(toggle(folds[1]).hasAttribute('aria-label')).toBe(false);
  });
});
