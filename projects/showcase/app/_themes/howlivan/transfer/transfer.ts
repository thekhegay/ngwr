import { afterNextRender, Component, computed, DestroyRef, inject, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrPlatform } from 'ngwr/platform';
import { WrProgress } from 'ngwr/progress';

import { Picture } from '../picture/picture';

const FILES = 14;

/** Files fly from one folder to another, and the bar fills block by block. */
@Component({
  selector: 'ngwr-howlivan-transfer',
  templateUrl: './transfer.html',
  styleUrl: './transfer.scss',
  imports: [Picture, WrButton, WrProgress],
  host: { '[class.ngwr-transfer--going]': 'going() && !done()' },
})
export class Transfer {
  protected readonly percent = signal(64);
  protected readonly going = signal(false);

  protected readonly done = computed(() => this.percent() >= 100);
  protected readonly file = computed(() =>
    this.done()
      ? `Done, ${FILES} of ${FILES}`
      : `Postcards, ${Math.floor((this.percent() / 100) * FILES) + 1} of ${FILES}`
  );
  protected readonly action = computed(() => (this.done() ? 'Again' : this.going() ? 'Pause' : 'Go on'));

  constructor() {
    const calm = inject(WrPlatform).prefersReducedMotion;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      this.going.set(!calm());
      const timer = setInterval(() => {
        if (this.going() && !this.done()) this.percent.update(percent => percent + 1);
      }, 400);
      destroyRef.onDestroy(() => clearInterval(timer));
    });
  }

  protected toggle(): void {
    if (this.done()) {
      this.percent.set(0);
      this.going.set(true);
    } else {
      this.going.update(going => !going);
    }
  }
}
