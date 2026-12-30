import { Component, signal } from '@angular/core';

import { BloomDrawing } from '../bloom/bloom';
import { type NoteValue, RING_THREAD, RING_THREADS, ringTurn, weave } from '../drawing';

/** The poster of the `oxendrup` page: a note, in a choice of six values. */
@Component({
  selector: 'ngwr-oxendrup-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [BloomDrawing],
})
export class Poster {
  protected readonly weave = weave({ width: 1296, height: 540, threads: 30, swing: 215, near: 118, far: 430 });
  protected readonly thread = RING_THREAD;
  protected readonly ring = Array.from({ length: RING_THREADS }, (_, i) => ringTurn(i));
  protected readonly micro = 'NGWR OXENDRUP '.repeat(26);

  protected readonly values: readonly NoteValue[] = [5, 10, 25, 50, 100, 250];
  protected readonly value = signal<NoteValue>(50);

  protected readonly dyes = [
    { name: 'Violet', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Blue, 10', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Green, 5', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Yellow, 50', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Red, 25', use: 'An error, a loss', tint: 'var(--wr-color-danger)' },
    { name: 'Brown, 100', use: 'Charts', tint: 'var(--wr-chart-4)' },
    { name: 'Ink', use: 'Text and signs', tint: 'var(--wr-color-on-surface)' },
  ];
}
