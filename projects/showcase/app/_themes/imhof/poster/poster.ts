import { Component, computed, input, signal } from '@angular/core';

import { ReliefMap } from '../map/map';
import { BANDS, heightAt, LAKE_LEVEL, metres, type Stop, TOP } from '../terrain';

const share = (height: number): number => ((height - LAKE_LEVEL) / (TOP - LAKE_LEVEL)) * 100;

/** The poster of the `imhof` page: a sheet of mountains that says the height under the pointer. */
@Component({
  selector: 'ngwr-imhof-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [ReliefMap],
})
export class Poster {
  readonly stop = input.required<Stop>();

  /** The height under the pointer. With no pointer the scale shows where the walker stands. */
  private readonly over = signal<number | null>(null);
  protected readonly height = computed(() => this.over() ?? this.stop().height);
  protected readonly mark = computed(() => share(this.height()));
  protected readonly metres = metres;

  protected readonly bands = BANDS.slice(1).map((top, i) => ({
    size: share(top) - share(BANDS[i]),
    tint: `var(--height-${i})`,
  }));
  protected readonly ticks = [1000, 1500, 2000, 2500, 3000].map(height => ({
    at: share(height),
    text: height.toLocaleString('en-US'),
  }));

  protected readonly dyes = [
    { name: 'Water', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Valley', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Scree', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Mark', use: 'An error, a loss', tint: 'var(--wr-color-danger)' },
    { name: 'Shade', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Meadow', use: 'The ground of a menu', tint: 'var(--wr-imhof-side)' },
    { name: 'Paper', use: 'The page', tint: 'var(--wr-color-surface)' },
  ];

  protected read(event: PointerEvent): void {
    const sheet = event.currentTarget as SVGSVGElement;
    const matrix = sheet.getScreenCTM();
    if (!matrix) return;
    const { x, y } = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    this.over.set(heightAt(x, y));
  }

  protected leave(): void {
    this.over.set(null);
  }
}
