import { Component, signal } from '@angular/core';

import { WrRadio, WrRadioGroup } from 'ngwr/radio';

import { CamelliaDrawing } from '../camellia/camellia';
import { camellia, leaf, vine } from '../drawing';
import { VineDrawing } from '../vine/vine';

/** The poster of the `yamaeda` page: the lid of a powder box, in a choice of four colours. */
@Component({
  selector: 'ngwr-yamaeda-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
  imports: [CamelliaDrawing, VineDrawing, WrRadio, WrRadioGroup],
})
export class Poster {
  protected readonly low = vine({
    from: [330, 566, 0.06],
    length: 850,
    side: -1,
    width: 9,
    seed: 7,
    root: -0.00012,
    curl: 3,
    late: 12,
    twigs: 0.5,
  });
  protected readonly high = [
    vine({ from: [262, 330, -1.36], length: 610, side: 1, width: 7.5, seed: 4, root: 0.0026, late: 3.4, twigs: 0.9 }),
    vine({ from: [230, 330, -2], length: 430, side: -1, width: 6, seed: 12, root: -0.003 }),
  ];
  protected readonly leaves = [
    leaf([236, 420, 2.55], 226, 50),
    leaf([250, 430, 0.72], 250, 52),
    leaf([250, 400, -2.35], 206, 46),
    leaf([230, 420, 1.72], 190, 42),
    leaf([260, 390, -0.62], 190, 40),
  ];
  protected readonly large = camellia(236, 400, 156, 0.3, 3);
  protected readonly small = camellia(452, 512, 84, 1, 5);

  protected readonly lid = signal<unknown>('mint');
  protected readonly lids = [
    { value: 'mint', name: 'Mint' },
    { value: 'powder', name: 'Powder' },
    { value: 'ochre', name: 'Ochre' },
    { value: 'night', name: 'Night' },
  ];

  protected readonly dyes = [
    { name: 'Camellia', use: 'The main action, what is chosen', tint: 'var(--wr-color-primary)' },
    { name: 'Mint', use: 'The ground under a drawing', tint: 'var(--wr-yamaeda-mint)' },
    { name: 'Leaf', use: 'Done, growing', tint: 'var(--wr-color-success)' },
    { name: 'Pollen', use: 'Waiting, running out', tint: 'var(--wr-color-warning)' },
    { name: 'Persimmon', use: 'An error, a loss', tint: 'var(--wr-color-danger)' },
    { name: 'Iris', use: 'Help, something new', tint: 'var(--wr-color-info)' },
    { name: 'Powder', use: 'The page', tint: 'var(--wr-color-surface)' },
  ];
}
