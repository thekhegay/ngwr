import { Component, signal } from '@angular/core';

import { WrButton } from 'ngwr/button';
import { WrSlot, WrSlotOutlet } from 'ngwr/directives';
import { WrLayout, WrLayoutContent, WrLayoutHeader } from 'ngwr/layout';
import { WrSegmented, type WrSegmentedOption } from 'ngwr/segmented';

import {
  DocApiComponent,
  type DocApiRow,
  DocCodeComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';

type Screen = 'orders' | 'customers';

@Component({
  selector: 'ngwr-slot-page',
  templateUrl: './slot.html',
  imports: [
    WrButton,
    WrLayout,
    WrLayoutContent,
    WrLayoutHeader,
    WrSegmented,
    WrSlot,
    WrSlotOutlet,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class SlotPage {
  protected readonly screen = signal<Screen>('orders');
  protected readonly screens: readonly WrSegmentedOption<Screen>[] = [
    { value: 'orders', label: 'Orders' },
    { value: 'customers', label: 'Customers' },
  ];
  protected readonly created = signal(0);

  protected open(screen: Screen | null): void {
    if (screen) this.screen.set(screen);
  }

  protected readonly snippets = {
    usage: `<!-- shell.html -->
<wr-layout-header>
  <h1>{{ title() }}</h1>
  <ng-container wrSlotOutlet="actions" />
</wr-layout-header>
<wr-layout-content>
  <router-outlet />
</wr-layout-content>

<!-- orders.html, a routed screen -->
<ng-container *wrSlot="'actions'">
  <button wr-btn size="sm" (click)="create()">New order</button>
</ng-container>`,
    filled: `import { WrSlots } from 'ngwr/directives';

export class Shell {
  private readonly slots = inject(WrSlots);

  protected readonly hasActions = computed(() => this.slots.template('actions') !== null);
}`,
  };

  protected readonly api: readonly DocApiRow[] = [
    {
      name: '*wrSlot',
      description: 'On a template in a screen: hands it to the slot of this name while the screen lives.',
      type: 'string',
      default: 'required',
    },
    {
      name: 'wrSlotOutlet',
      description: 'On an element or an `<ng-container>` in the shell: draws the template of this name there.',
      type: 'string',
      default: 'required',
    },
    {
      name: 'WrSlots.template(name)',
      description: 'The template on show in a slot, or `null`. It reads a signal, so a `computed` follows it.',
      type: '(name: string) => TemplateRef<unknown> | null',
      default: '—',
    },
  ];
}
