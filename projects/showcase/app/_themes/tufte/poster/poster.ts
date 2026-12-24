import { Component, computed, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';

import { field, hours, late, rides, rules, stops } from '../day';

/** The poster of the `tufte` page: a day of couriers as a timetable, a line to each. */
@Component({
  selector: 'ngwr-tufte-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [WrButton],
})
export class Poster {
  protected readonly field = field;
  protected readonly rules = rules;
  protected readonly hours = hours;
  protected readonly stops = stops;
  protected readonly rides = rides;
  protected readonly late = late;

  protected readonly pointed = signal<number | null>(null);
  protected readonly held = signal<number | null>(null);
  /** The courier on their own, the rest pale. */
  protected readonly shown = computed(() => this.pointed() ?? this.held());
  protected readonly story = computed(() => rides.find(ride => ride.number === this.shown())?.story);

  protected readonly dyes = [
    { name: 'Ink', use: 'Text, the main action', tint: 'var(--wr-color-on-surface)' },
    { name: 'Red', use: 'An error, or where to look', tint: 'var(--wr-color-danger)' },
    { name: 'Blue', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Green', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Ochre', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Sand', use: 'Lines of fields and grids', tint: 'var(--wr-tufte-line)' },
    { name: 'Paper', use: 'The page', tint: 'var(--wr-color-surface)' },
  ];

  protected hold(number: number): void {
    this.held.update(held => (held === number ? null : number));
  }

  /** Through the couriers in the order they leave, and past the last to the whole day. */
  protected step(by: 1 | -1): void {
    const count = rides.length + 1;
    this.held.update(held => ((held ?? 0) + by + count) % count || null);
  }
}
