import { Component } from '@angular/core';

import { COMPONENT_GROUPS } from '../../../_layout/sidebar/configs/components.config';

interface Arc {
  readonly title: string;
  readonly count: number;
  readonly path: string;
}

const CENTRE = 500;
/** One component takes 1/32 of a circle. */
const STEP = 360 / 32;

function point(radius: number, angle: number): string {
  const turn = ((angle - 90) * Math.PI) / 180;
  return `${(CENTRE + radius * Math.cos(turn)).toFixed(1)} ${(CENTRE + radius * Math.sin(turn)).toFixed(1)}`;
}

/** A ring sector per catalog group. Each is wider than the last and starts where it ended. */
function draw(): readonly Arc[] {
  const groups = COMPONENT_GROUPS.map(({ title, children }) => ({ title, count: children?.length ?? 0 })).sort(
    (a, b) => a.count - b.count
  );
  let inner = 62;
  let start = 0;

  return groups.map(({ title, count }, i) => {
    const width = 16 * 1.235 ** i;
    const outer = inner + width;
    const end = start + count * STEP;
    const big = end - start > 180 ? 1 : 0;
    const path =
      `M${point(outer, start)}A${outer} ${outer} 0 ${big} 1 ${point(outer, end)}` +
      `L${point(inner, end)}A${inner} ${inner} 0 ${big} 0 ${point(inner, start)}Z`;
    inner = outer + width * 0.42;
    start = end % 360;
    return { title, count, path };
  });
}

/** The poster of the `brockinger` page: the catalog as arcs on red. */
@Component({
  selector: 'ngwr-brockinger-poster',
  templateUrl: './poster.html',
  styleUrl: './poster.scss',
})
export class Poster {
  protected readonly arcs = draw();
  protected readonly legend = [...this.arcs].reverse();
}
