import { Component } from '@angular/core';

import { WrTag } from 'ngwr/badge';
import type { WrColor } from 'ngwr/theme';

import { BloomDrawing } from '../bloom/bloom';
import { type NoteValue, weave } from '../drawing';

interface Note {
  readonly value: NoteValue;
  readonly flower: string;
}

interface Sign {
  readonly name: string;
  readonly means: string;
  readonly color: WrColor;
}

/** Six notes in the order of the chart colours, and the signs a state is read by. */
@Component({
  selector: 'ngwr-oxendrup-purse',
  templateUrl: './purse.html',
  styleUrl: './purse.scss',
  imports: [BloomDrawing, WrTag],
})
export class Purse {
  protected readonly strip = weave({ width: 420, height: 120, threads: 14, swing: 50, near: 44, far: 160 });

  protected readonly notes: readonly Note[] = [
    { value: 10, flower: 'Cornflower' },
    { value: 25, flower: 'Poppy' },
    { value: 250, flower: 'Aster' },
    { value: 100, flower: 'Pine cone' },
    { value: 50, flower: 'Rudbeckia' },
    { value: 5, flower: 'Dill' },
  ];

  protected readonly signs: readonly Sign[] = [
    { name: 'Three dots', means: 'Done', color: 'success' },
    { name: 'Two dots', means: 'Waiting', color: 'warning' },
    { name: 'One dot', means: 'New', color: 'info' },
    { name: 'A bar', means: 'Cancelled', color: 'danger' },
  ];
}
