import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { WrTree } from './tree';
import type { WrTreeNode } from './types';

@Component({
  imports: [WrTree],
  template: `<wr-tree [nodes]="nodes" filter="Артем" />`,
})
class Host {
  readonly nodes: readonly WrTreeNode[] = [
    { id: 'a', label: 'Артём' },
    { id: 'b', label: 'Борис' },
  ];
}

describe('WrTree filter folds accents', () => {
  it('matches a label written with a mark by its plain spelling', () => {
    TestBed.resetTestingModule();
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent;
    expect(text).toContain('Артём');
    expect(text).not.toContain('Борис');
  });
});
