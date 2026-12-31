import { Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';

import { ARROW } from '../arrow';
import { flightsFrom, turned } from '../flights';

/** Rows on the board. */
const ROWS = 5;
/** Between two flaps of one cell, in milliseconds. */
const BEAT = 50;
/** Every cell has come to rest by this turn: the longest wait and a whole drum. */
const LAST = 45;

/** The parts of a row and the cells each of them has. */
const PARTS = [
  { name: 'time', cells: 5 },
  { name: 'city', cells: 9 },
  { name: 'gate', cells: 3 },
  { name: 'status', cells: 9 },
] as const;

/** The poster of the `wisskho` page: a sign under the ceiling and a flap board that turns letter by letter. */
@Component({
  selector: 'ngwr-wisskho-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [WrButton],
})
export class Poster {
  private timer?: ReturnType<typeof setInterval>;
  private readonly first = signal(0);
  private readonly turn = signal(LAST);

  private readonly flights = computed(() =>
    flightsFrom(this.first(), ROWS).map((flight, row) => ({
      ...flight,
      // The first to leave is boarding, unless something is wrong with it.
      status: row === 0 && flight.status === 'On time' ? 'Boarding' : flight.status,
    }))
  );
  private readonly target = computed(() =>
    this.flights().map(flight => PARTS.map(({ name, cells }) => flight[name].toUpperCase().padEnd(cells)))
  );
  /** What the board showed when it began to turn. */
  private readonly before = signal(this.target());

  protected readonly arrow = ARROW;
  protected readonly gone = signal('');
  protected readonly lines = computed(() =>
    this.flights().map((flight, row) => ({
      ...flight,
      parts: PARTS.map(({ name }, part) => ({
        name,
        cells: Array.from(this.target()[row][part], (sign, i) => {
          const turns = this.turn() - row * 2 - part * 2 - Math.floor(i / 2);
          const shown = turned(this.before()[row][part][i], sign, turns);
          return { sign: shown, turning: turns > 0 && shown !== sign };
        }),
      })),
    }))
  );

  protected readonly dyes = [
    { name: 'Yellow', use: 'Leads on: the action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Green', use: 'Tells: help, done', tint: '#00754a' },
    { name: 'Flap', use: 'Totals and tooltips', tint: 'var(--wr-wisskho-flap)' },
    { name: 'Orange', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red', use: 'An error, a removal', tint: 'var(--wr-color-danger)' },
    { name: 'Blue', use: 'New, the focus', tint: 'var(--wr-color-info)' },
    { name: 'Ink', use: 'Text and lines', tint: 'var(--wr-color-on-surface)' },
  ];

  constructor() {
    inject(DestroyRef).onDestroy(() => clearInterval(this.timer));
  }

  protected next(): void {
    const [{ time, city }] = this.flights();
    this.gone.set(`The ${time} to ${city} is off the board.`);
    this.before.set(this.lines().map(({ parts }) => parts.map(({ cells }) => cells.map(({ sign }) => sign).join(''))));
    this.first.update(first => first + 1);

    clearInterval(this.timer);
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      this.turn.set(LAST);
      return;
    }
    this.turn.set(0);
    this.timer = setInterval(() => {
      this.turn.update(turn => turn + 1);
      if (this.turn() >= LAST) clearInterval(this.timer);
    }, BEAT);
  }
}
