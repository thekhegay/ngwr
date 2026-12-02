import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { COMPILE_TIMEOUT, compileSass } from '../spec-sass';

import { WrTree } from './tree';
import type { WrTreeNode } from './types';

const NODES: readonly WrTreeNode[] = [{ id: 'src', label: 'src', children: [{ id: 'app', label: 'app' }] }];

@Component({
  imports: [WrTree],
  template: `
    <wr-tree data-k="inline" [nodes]="nodes" />
    <wr-tree data-k="overlay" openOn="overlay" [nodes]="nodes" />
  `,
})
class Host {
  readonly nodes = NODES;
}

const STROKE = ['fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin'] as const;

describe('WrTree node toggle', () => {
  it('draws the outline chevron of the trigger, turned to point at the children', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    const toggle = el.querySelector<SVGElement>('[data-k="inline"] button.wr-tree__toggle svg')!;
    const trigger = el.querySelector<SVGElement>('[data-k="overlay"] .wr-tree__chevron')!;

    expect(toggle.classList.contains('wr-icon__svg')).toBe(true);
    expect(toggle.getAttribute('viewBox')).toBe(trigger.getAttribute('viewBox'));
    for (const name of STROKE) expect(toggle.getAttribute(name)).toBe(trigger.getAttribute(name));
    expect(toggle.getAttribute('fill')).toBe('none');
    expect(toggle.getAttribute('aria-hidden')).toBe('true');
    expect(toggle.querySelector('path')!.getAttribute('d')).toBe('m9 6 6 6-6 6');
  });

  it(
    'fills the toggle box and keeps the turn on open and the RTL flip',
    () => {
      const css = compileSass(`@use 'tree/styles';`).replace(/\/\*[\s\S]*?\*\//g, '');

      expect(css).toMatch(/\.wr-tree__toggle \.wr-icon__svg\s*\{\s*inline-size:\s*1rem;\s*block-size:\s*1rem;\s*\}/);
      expect(css).toMatch(/\.wr-tree__toggle\s*\{[^}]*width:\s*1rem;\s*height:\s*1rem;/);
      expect(css).toMatch(/\.wr-tree__row\[aria-expanded=true\] \.wr-tree__toggle\s*\{\s*transform:\s*rotate\(90deg\)/);
      expect(css).toMatch(
        /\[dir=rtl\] \.wr-tree__row\[aria-expanded=false\] \.wr-tree__toggle\s*\{\s*transform:\s*scaleX\(-1\)/
      );
    },
    COMPILE_TIMEOUT
  );
});
