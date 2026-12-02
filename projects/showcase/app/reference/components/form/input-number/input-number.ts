import { Component, signal } from '@angular/core';

import { WrInputNumber } from 'ngwr/input-number';

import InputNumberPreview from './input-number.preview';

import {
  DocApiComponent,
  DocCodeComponent,
  DocOverviewComponent,
  DocPageComponent,
  DocSectionComponent,
  DocSnippetComponent,
} from '#core/components';
import { API } from '#core/generated/api';

@Component({
  selector: 'ngwr-input-number-page',
  templateUrl: './input-number.html',
  imports: [
    InputNumberPreview,
    DocOverviewComponent,
    WrInputNumber,
    DocPageComponent,
    DocSectionComponent,
    DocSnippetComponent,
    DocCodeComponent,
    DocApiComponent,
  ],
})
export default class InputNumberPageComponent {
  protected readonly basic = signal<number | null>(1);
  protected readonly bounded = signal<number | null>(50);
  protected readonly price = signal<number | null>(199.99);
  protected readonly weight = signal<number | null>(2.5);
  protected readonly noSteppers = signal<number | null>(42);
  protected readonly blockValue = signal<number | null>(8);
  protected readonly clearableValue = signal<number | null>(12);
  protected readonly loadingValue = signal<number | null>(3);
  protected readonly amount = signal<string | null>('0.2');
  protected readonly cents = signal<string | null>('19.99');

  protected readonly snippets = {
    basic: `<wr-input-number [(value)]="value" />`,

    bounded: `<wr-input-number [(value)]="value" [min]="0" [max]="100" [step]="5" />`,

    price: `<wr-input-number [(value)]="price" prefix="$" [decimals]="2" />`,

    weight: `<wr-input-number [(value)]="weight" suffix="kg" [decimals]="1" [step]="0.1" />`,

    decimal: `readonly amount = signal<string | null>('0.2');

<wr-input-number mode="decimal" [(value)]="amount" [step]="0.1" />
<wr-input-number mode="decimal" [(value)]="price" prefix="$" [decimals]="2" />`,

    noSteppers: `<wr-input-number [(value)]="value" [showSteppers]="false" />`,
    block: `<wr-input-number block [(value)]="value" />`,

    clearable: `<wr-input-number clearable [(value)]="value" />
<wr-input-number [loading]="checking()" [(value)]="value" />`,
  };

  protected readonly api = API.WrInputNumber;
}
