import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { afterEach, describe, expect, it } from 'vitest';

import { WrMention } from './mention';
import type { WrMentionItem } from './types';

@Component({
  imports: [WrMention],
  template: `<textarea wrMention [wrMentionItems]="items"></textarea>`,
})
class Host {
  readonly items: readonly WrMentionItem[] = [
    { id: 'a', label: 'Артём' },
    { id: 'b', label: 'Борис' },
  ];
}

describe('WrMention filter folds accents', () => {
  afterEach(() => TestBed.resetTestingModule());

  it('matches a label written with a mark by its plain spelling', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const field = (fixture.nativeElement as HTMLElement).querySelector<HTMLTextAreaElement>('textarea')!;
    field.value = '@Артем';
    field.selectionStart = field.selectionEnd = field.value.length;
    field.dispatchEvent(new Event('input', { bubbles: true }));
    fixture.detectChanges();

    const labels = [...document.querySelectorAll<HTMLElement>('[role="option"]')].map(o => o.textContent.trim());
    expect(labels).toEqual(['Артём']);
  });
});
