import { Component, DestroyRef, inject, signal } from '@angular/core';

import { WrAlert } from 'ngwr/alert';
import { WrButton } from 'ngwr/button';
import { WrDialogClose, WrDialogContent, WrDialogFooter, WrDialogRef, WrDialogTitle } from 'ngwr/dialog';

@Component({
  selector: 'ngwr-saving-dialog',
  templateUrl: './saving-dialog.html',
  imports: [WrAlert, WrButton, WrDialogTitle, WrDialogContent, WrDialogFooter, WrDialogClose],
})
export class SavingDialogComponent {
  private readonly ref = inject<WrDialogRef<SavingDialogComponent, string>>(WrDialogRef);

  protected readonly saving = signal(false);
  protected readonly error = signal('');
  private attempts = 0;

  // A stand-in for the request: 1.5 s, refused the first time.
  private timer?: ReturnType<typeof setTimeout>;

  constructor() {
    this.ref.keepOpenWhile(this.saving);
    inject(DestroyRef).onDestroy(() => clearTimeout(this.timer));
  }

  protected save(): void {
    this.saving.set(true);
    this.error.set('');
    this.timer = setTimeout(() => {
      this.saving.set(false);
      if (++this.attempts === 1) this.error.set('The server refused: this name is taken.');
      else this.ref.close('saved');
    }, 1500);
  }
}
