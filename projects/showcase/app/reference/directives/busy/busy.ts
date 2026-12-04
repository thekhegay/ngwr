import { Component, signal } from '@angular/core';

import { WrBusy } from 'ngwr/busy';
import { WrButton } from 'ngwr/button';
import { WrInput } from 'ngwr/input';

import { DocApiComponent, DocPageComponent, DocSectionComponent, DocSnippetComponent } from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-busy-page',
  templateUrl: './busy.html',
  imports: [WrBusy, WrButton, WrInput, DocPageComponent, DocSectionComponent, DocSnippetComponent, DocApiComponent],
})
export default class BusyPage {
  protected readonly busy = signal(false);

  protected readonly snippets = {
    usage: `<form [wrBusy]="busy()" wrBusyLabel="Saving">
  <input wrInput placeholder="Name" aria-label="Name" />
  <wr-btn (click)="save()">Save</wr-btn>
</form>`,
  };

  protected readonly api = API.WrBusy;

  protected save(): void {
    this.busy.set(true);
    setTimeout(() => this.busy.set(false), 2000);
  }
}
