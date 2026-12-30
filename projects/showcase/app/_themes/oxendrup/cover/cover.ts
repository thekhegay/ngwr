import { Component } from '@angular/core';

import { BloomDrawing } from '../bloom/bloom';
import { RING_THREAD, RING_THREADS, ringTurn, weave } from '../drawing';

/** A small poster of the `oxendrup` theme. Its colours are its own, whichever theme the page wears. */
@Component({
  selector: 'ngwr-oxendrup-cover',
  templateUrl: './cover.html',
  styleUrl: './cover.scss',
  imports: [BloomDrawing],
})
export class OxendrupCover {
  protected readonly weave = weave({ width: 700, height: 300, threads: 18, swing: 118, near: 70, far: 240 });
  protected readonly thread = RING_THREAD;
  protected readonly ring = Array.from({ length: RING_THREADS }, (_, i) => ringTurn(i));
}
