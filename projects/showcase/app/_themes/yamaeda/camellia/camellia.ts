import { Component, input } from '@angular/core';

import type { Camellia, Leaf } from '../drawing';

/** A camellia inside any drawing, over the leaves it lies on. Its rounds of petals turn apart under the pointer. */
@Component({
  selector: 'g[ngwr-yamaeda-camellia]',
  templateUrl: './camellia.html',
  styleUrl: './camellia.scss',
})
export class CamelliaDrawing {
  readonly flower = input.required<Camellia>();
  readonly leaves = input<readonly Leaf[]>([]);
}
