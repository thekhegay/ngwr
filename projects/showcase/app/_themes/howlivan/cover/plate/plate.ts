import { Component, computed, input, numberAttribute } from '@angular/core';

const PAGE = '#d2d2ce';

/** The four lines of a relief from the outer one in, then what is inside them. */
const RELIEFS = {
  raise: ['#0c0c0c', '#ffffff', '#85857f', '#e6e6e3', PAGE],
  sink: ['#ffffff', '#85857f', '#e6e6e3', '#0c0c0c', '#ffffff'],
  desk: ['#ffffff', '#85857f', '#e6e6e3', '#0c0c0c', '#007c7c'],
} as const;

/** Where a box of the relief starts, and how much smaller than the plate it is. */
const STEPS = [
  { at: 0, cut: 0 },
  { at: 0, cut: 1 },
  { at: 1, cut: 2 },
  { at: 1, cut: 3 },
  { at: 2, cut: 4 },
] as const;

/** A plate of the cover: five boxes, one over another, that leave four lines. */
@Component({
  selector: 'svg:g[ngwr-howlivan-plate]',
  templateUrl: './plate.html',
})
export class Plate {
  readonly relief = input.required<keyof typeof RELIEFS>({ alias: 'ngwr-howlivan-plate' });
  readonly width = input.required({ transform: numberAttribute });
  readonly height = input.required({ transform: numberAttribute });

  protected readonly sides = computed(() => STEPS.map((step, i) => ({ ...step, fill: RELIEFS[this.relief()][i] })));
}
