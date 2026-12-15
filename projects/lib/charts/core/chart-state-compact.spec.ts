import { Component, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { describe, expect, it } from 'vitest';

import { type WrChartStateKind, WrChartState } from './chart-state';

@Component({
  imports: [WrChartState],
  template: `<wr-chart-state [kind]="kind()" [compact]="compact()" label="Loading…" />`,
})
class Host {
  readonly kind = signal<WrChartStateKind>('loading');
  readonly compact = signal(true);
}

describe('WrChartState compact', () => {
  it('marks the host and keeps the message in the DOM', () => {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const state = (fixture.nativeElement as HTMLElement).querySelector<HTMLElement>('.wr-chart-state')!;

    expect(state.classList).toContain('wr-chart-state--compact');
    expect(state.querySelector('.wr-chart-state__label')!.textContent).toBe('Loading…');
    expect(state.querySelector('.wr-chart-state__spinner')).not.toBeNull();

    fixture.componentInstance.kind.set('error');
    fixture.detectChanges();
    expect(state.querySelector('.wr-chart-state__spinner')).toBeNull();
    expect(state.getAttribute('role')).toBe('alert');

    fixture.componentInstance.compact.set(false);
    fixture.detectChanges();
    expect(state.classList).not.toContain('wr-chart-state--compact');
    fixture.destroy();
  });
});
