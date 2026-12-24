import { Component, DestroyRef, inject } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrWindowManager, WrWindowTaskbar } from 'ngwr/window';

import { Mines } from '../mines/mines';
import { Transfer } from '../transfer/transfer';

/** The windows of the poster again, as `ngwr/window` opens them. They close with the page. */
@Component({
  selector: 'ngwr-howlivan-floating',
  templateUrl: './floating.html',
  styleUrl: './floating.scss',
  imports: [WrButton, WrWindowTaskbar],
})
export class Floating {
  private readonly windows = inject(WrWindowManager);

  constructor() {
    inject(DestroyRef).onDestroy(() => this.windows.closeAll());
  }

  protected play(): void {
    this.windows.open(Mines, { id: 'howlivan-mines', title: 'Mines', os: 'windows', width: 320, height: 432 });
  }

  protected move(): void {
    this.windows.open(Transfer, {
      id: 'howlivan-moving',
      title: 'Moving files',
      os: 'windows',
      // Beside the game, or as near as the screen lets it.
      x: 400,
      width: 400,
      height: 260,
    });
  }
}
