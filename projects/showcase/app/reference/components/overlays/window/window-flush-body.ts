import { Component, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WR_WINDOW_REF } from 'ngwr/window';

/** Body for the flush demo: a list that scrolls above a bar that stays. */
@Component({
  selector: 'ngwr-window-flush-body',
  imports: [WrButton],
  templateUrl: './window-flush-body.html',
  styleUrl: './window-flush-body.scss',
})
export default class WindowFlushBodyComponent {
  protected readonly ref = inject(WR_WINDOW_REF);

  protected readonly lines = Array.from({ length: 40 }, (_, i) => `Step ${i + 1} of 40 finished`);
}
