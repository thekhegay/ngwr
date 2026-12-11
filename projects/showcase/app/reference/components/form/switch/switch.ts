import { Component, DestroyRef, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';

import { WrSwitch } from 'ngwr/switch';

import SwitchPreview from './switch.preview';

import {
  DocApiComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-switch-page',
  templateUrl: './switch.html',
  imports: [
    SwitchPreview,
    DocOverviewComponent,
    FormsModule,
    WrSwitch,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocApiComponent,
  ],
})
export default class SwitchPageComponent {
  protected readonly enabled = signal(true);

  /** Controlled demo: a fake 700 ms request that fails every other time. */
  protected readonly served = signal(false);
  protected readonly saving = signal(false);
  protected readonly failed = signal(false);
  private attempts = 0;
  private saveTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      if (this.saveTimer) clearTimeout(this.saveTimer);
    });
  }

  protected save(next: boolean): void {
    this.saving.set(true);
    this.failed.set(false);
    this.saveTimer = setTimeout(() => {
      this.saving.set(false);
      if (++this.attempts % 2 === 0) this.failed.set(true);
      else this.served.set(next);
    }, 700);
  }

  protected readonly snippets = {
    basic: `<wr-switch [(checked)]="enabled">Notifications</wr-switch>`,
    disabled: `<wr-switch [disabled]="true">Disabled</wr-switch>`,
    loading: `<wr-switch loading>Saving</wr-switch>
<wr-switch loading [checked]="true">Saving</wr-switch>`,
    controlledHtml: `<wr-switch
  controlled
  [checked]="equipment().enabled"
  [loading]="saving()"
  (checkedRequest)="save($event)"
>
  Equipment enabled
</wr-switch>`,
    controlledTs: `private readonly http = inject(HttpClient);

readonly equipment = signal<Equipment>({ id: 7, enabled: false });
readonly saving = signal(false);

save(enabled: boolean): void {
  this.saving.set(true);
  this.http
    .patch<Equipment>('/api/equipment/7', { enabled })
    .pipe(finalize(() => this.saving.set(false)))
    // On an error nothing is written, so the switch is still where the server is.
    .subscribe(saved => this.equipment.set(saved));
}`,
  };

  protected readonly api = API.WrSwitch;
}
